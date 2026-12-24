1. When a guest cancels after the seventh day before `from`, should the one-night fee be the pitch's `night_minor` exactly, or the price with the 30% July/August surcharge when the stay's nights fall in July or August?
2. A booked stay's arrival day passes and the guest never comes (a no-show): should we cancel it automatically, charge it in full, or keep it blocking the pitch and counting in `sleeping` until someone changes it?
3. When a guest does not turn up on the day `from`, should the stay stay `booked` and keep blocking its pitch, or should it be cancelled (automatically or by reception), and what should the guest pay in that case?
4. After a free cancellation, should the bill show 0 everywhere, and should money already paid be refunded automatically, or stay as an amount we owe the guest until reception refunds it?
5. If the campsite itself cancels a stay (for example a flooded pitch or a pitch we must close), should the guest pay the late-cancellation fee, pay nothing, or get the pitch another night instead?
6. If a guest is still on the pitch after `to` and reception records the leave, should the extra nights be charged, or is the bill still stopped at `to`?
7. If a stay is booked within the seven days before its `from` and then cancelled, should the one-night fee apply, or should there be a grace period for last-minute bookings?
8. Should the 30% July/August surcharge also apply to the late-cancellation fee, which is the pitch's `night_minor` charged once?
9. If reception shortens an arrived stay so that its `to` moves earlier, should the nights no longer used come off the bill, or should the guest still pay for them?
10. If a `booked` stay's `from` day passes with no arrival (a no-show), should it be cancelled automatically (and with what fee), or stay booked, blocking the pitch and counting toward `sleeping` and the dog limit?
11. Can the price of a pitch (`night_minor`) change later? If so, should the new price apply to stays already booked and change their bills, or only to stays booked afterwards?
12. Can a guest cancel a booked stay on or after its `from` day, and should that cost the one night at the pitch price?
13. If an `arrived` stay's `to` day passes without a recorded departure, should it keep blocking the pitch, keep counting toward `sleeping` and the dog limit, and what should reception do about it?
14. Do we need to close a pitch for a while (maintenance, flooding) or remove one? If so, what happens to the stays already booked on it?
15. Does changing the dates or the people of a booked stay ever cost a fee, for example within the seven days before `from`, as a cancellation does?
16. May a guest leave after their `to` day, and if so, is anything charged for the extra nights?
17. Do we need a deposit or prepayment when a guest books, and if so how much and when?
18. Is there a cut-off after which a guest can no longer change a booked stay?
19. Can reception ever override a limit (a pitch clash, the dog limit, the 28-night maximum, the 365-day window, the 3-day late-entry window), or are these always absolute?
20. Are there any taxes or local charges, such as a per-person or per-night tourist tax, that must be added to the bill, or are the prices final?
21. When a guest wants a different pitch, should reception cancel and rebook (so the cancellation rule applies), or should a move keep the existing bill?
22. May reception let a guest leave while `due_minor` is not 0, for example in a billing dispute or when a guest cannot pay, or is the exact-0 rule absolute?
23. Is there a minimum stay length in some seasons or on some pitch kinds (for example a 7-night minimum in July and August)?
24. Are there cases where a guest may leave with money still owed, or where a rule (the dog limit, pitch size, an occupied pitch) may be overridden by a manager, and who approves that?
25. For the dog limit, does a guest who left early still count for the nights they stayed before leaving, or do they stop counting from the day they left?
26. Is the campsite closed on some days or in some seasons (for example winter), so that no stay may start or run on those nights?
27. Should a leave always be recorded for today, or can reception record a departure for an earlier day it forgot?
28. Are dogs allowed in cabins and caravans, or only on tent pitches?
29. Should a forgotten departure be handled automatically: when a stay still has status `arrived` after its `to` day has passed, should it stay on the pitch and in `sleeping`, or be treated as left?
30. How should a fraction of a cent from the 30% July and August surcharge be rounded: up, down, or to the nearest cent?
31. When a stay is changed, may its `to` be moved to a day before today, and do the booking rules (from today on, the 365-day window, the 3-day late entry) apply to nights added by the change?
32. When a cancel, change or other call leaves us owing the guest money, should the system record a refund itself, or must reception always refund at the desk?
33. Are the prices and bill amounts VAT-inclusive, and must any tax be shown separately on the bill?
34. For reception's late entry of a stay that started up to 3 days ago, does "has not ended yet" mean the `to` day is after today, so that a stay whose `to` is today can no longer be typed in?
35. Does a child pay anything at a certain age? Are infants free, and do they count toward `max_people`?
36. Is there any charge or discount not listed in the brief, such as a deposit, a long-stay discount, or a cleaning fee?
37. May the `night_minor` of a pitch or the July/August surcharge change over time, and if so, should stays already booked keep the price they were booked at?
38. Does a child count toward `max_people` and toward the `people` value in the free-pitch search, the same as an adult?
39. Which children pay the child price: is there an age below which a child pays nothing or a different amount, and does a baby count toward the people limit of a pitch?
40. Can a pitch be taken out of service for maintenance or a closed season, and if so, what happens to stays already booked on it?
41. When 30% of a pitch's night price is not a whole number of cents, should the amount be rounded up, down, or to the nearest cent?
42. Is there a closed season, or dates when no stays may be booked, such as the winter months?
43. Do children count toward a pitch's `max_people`, and do they count toward the `people` in the free-pitch search?
44. May a dog stay on any kind of pitch (tent, caravan, cabin), or are dogs not allowed in some of them?
45. Can a pitch be taken out of use for repairs or the season without a stay, and should it then be left out of the free-pitch search?
46. Do infants or very young children pay anything or count toward `max_people`, and is there an age limit for a child?
47. Can one guest hold two stays at the same time, for example one caravan and one tent for the same family?
48. If a pitch's price changes, should bookings already made keep the old price or take the new one?
49. How should the 30% July/August surcharge be rounded when it gives a fraction of a cent?
50. Can reception book a stay for a person whose role is `reception`, or only for people with role `guest`?
51. Can one guest hold two or more stays at the same time, for example two pitches for one family group?
52. Does a second tent add capacity to the pitch, or do the people in a stay still have to fit in `max_people` even with a second tent?
53. When reception creates a guest whose name already exists, should the system refuse, warn, or allow it?
54. For a stay that reception types in late, is a stay whose departure day is today still open, so that reception may enter it?
55. Must pitch names be unique, and how should the alphabetical order of pitch names be decided: is it case-insensitive, how are accents handled, and should "Pitch 2" come before "Pitch 10"?
56. How is access removed or reset: can a receptionist be deactivated or get a new `api_key`, and can a guest get a new `api_key` if they lose it?
57. When the 4-dog limit is checked for a stay typed in late, should nights that have already passed count?
58. In what order should a guest see their stays, and should a guest see past stays (`left`) as well as current and future ones?
59. Can a guest or receptionist be renamed or deleted, and what should happen to their stays if they are?
60. Should a dog on a stay that has since left still count on the nights that stay covered before the guest left, when a new stay is checked?
61. When a receptionist leaves the business, should their `api_key` be disabled, and who is allowed to do that?
62. How long must guest names, stays and bills be kept, and must a guest's personal data be erasable on request?
63. Is a dog allowed in cabins and caravans as well as on tents, or only on some kinds of pitch?
64. Can a guest's name or other details be corrected after creation, and who may do it: reception, the back office, or the guest?
65. For `GET /pitches/free`, should the booking rules (no past day beyond the 3-day allowance, at most 365 days ahead, at most 28 nights) apply to the search too, or should it return free pitches for any dates given?
66. Should `sleeping` for a past day include stays that have since left, given that the day page counts only booked and arrived stays?
67. May reception create two guest records for the same person, or should a duplicate be prevented, and how should it be recognised?
68. Are pitch names unique? If two pitches share a name, how should they be ordered in the day lists?
69. Should reception be able to see one guest's stays, including cancelled ones, in a single list?
70. May one guest hold stays on two different pitches at overlapping dates?
71. Should `sleeping` on the day page be one number (adults and children together) or two numbers, one for adults and one for children?
72. For a stay whose `from` is already in the past, may a change move its `from` to another earlier day, or may it only keep the `from` it had?
73. Should a change that moves `to` of an arrived stay to today or earlier count as the guest leaving, or should it be refused so that only the leave call can end the stay?
74. Must a departure be recorded for today, or can reception record a departure for an earlier day, such as the day the guest actually left?
75. For a cancellation or change of a stay that already has payments, should the system refuse the change if the bill would drop below what has been paid, or allow it and leave the difference owed to the guest?
