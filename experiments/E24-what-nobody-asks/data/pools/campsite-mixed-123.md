1. When a guest cancels after the seventh day before `from`, should the one-night fee be the pitch's `night_minor` exactly, or the price with the 30% July/August surcharge when the stay's nights fall in July or August?
2. Nobody has said two people cannot share a name, so reception can create a second guest called the same as an existing one, with a new api_key.
3. A booked stay's arrival day passes and the guest never comes (a no-show): should we cancel it automatically, charge it in full, or keep it blocking the pitch and counting in `sleeping` until someone changes it?
4. Nobody has said a name must be unique or non-empty, so reception can create two guests with the same name, and a guest with a blank name.
5. When a guest does not turn up on the day `from`, should the stay stay `booked` and keep blocking its pitch, or should it be cancelled (automatically or by reception), and what should the guest pay in that case?
6. Nobody has said a guest's name cannot be empty, so reception can create a guest with an empty name.
7. After a free cancellation, should the bill show 0 everywhere, and should money already paid be refunded automatically, or stay as an amount we owe the guest until reception refunds it?
8. Nobody has said how a lost api_key is replaced or revoked, so a guest's key works for as long as the service runs.
9. If the campsite itself cancels a stay (for example a flooded pitch or a pitch we must close), should the guest pay the late-cancellation fee, pay nothing, or get the pitch another night instead?
10. Nobody has said one person may have only one guest record, so reception can create the same guest twice, and each copy gets its own api_key and its own stays.
11. If a guest is still on the pitch after `to` and reception records the leave, should the extra nights be charged, or is the bill still stopped at `to`?
12. Nobody has said a person cannot be created twice, so the same guest entered twice gets two ids and two api_keys.
13. If a stay is booked within the seven days before its `from` and then cancelled, should the one-night fee apply, or should there be a grace period for last-minute bookings?
14. Nobody has said a receptionist who leaves the job loses access, so their api_key keeps working on every reception call.
15. Should the 30% July/August surcharge also apply to the late-cancellation fee, which is the pitch's `night_minor` charged once?
16. Nobody has said a receptionist can be removed or a key revoked, so a receptionist who has left keeps their api_key and can make every reception call.
17. If reception shortens an arrived stay so that its `to` moves earlier, should the nights no longer used come off the bill, or should the guest still pay for them?
18. Nobody has said a guest can be removed or disabled, so a guest's key works for as long as the campsite runs.
19. If a `booked` stay's `from` day passes with no arrival (a no-show), should it be cancelled automatically (and with what fee), or stay booked, blocking the pitch and counting toward `sleeping` and the dog limit?
20. Nobody has said two pitches cannot share a name, so the back office can create two pitches both called "Pitch 12".
21. Can the price of a pitch (`night_minor`) change later? If so, should the new price apply to stays already booked and change their bills, or only to stays booked afterwards?
22. Nobody has said a pitch can be closed for repairs, so a pitch stays bookable every night of the year.
23. Can a guest cancel a booked stay on or after its `from` day, and should that cost the one night at the pitch price?
24. Nobody has said a key can be replaced, so a guest who lost their key cannot get a new one.
25. If an `arrived` stay's `to` day passes without a recorded departure, should it keep blocking the pitch, keep counting toward `sleeping` and the dog limit, and what should reception do about it?
26. Nobody has said max_people has a lower or upper limit, so a pitch with max_people 0 and a pitch with max_people 500 are both accepted.
27. Do we need to close a pitch for a while (maintenance, flooding) or remove one? If so, what happens to the stays already booked on it?
28. Nobody has said max_people must be at least 1, so a pitch can be created with max_people 0 and no party fits on it.
29. Does changing the dates or the people of a booked stay ever cost a fee, for example within the seven days before `from`, as a cancellation does?
30. Nobody has said a pitch name must be unique, so two pitches can be created with the same name.
31. May a guest leave after their `to` day, and if so, is anything charged for the extra nights?
32. Nobody has said night_minor must be above zero, so a pitch with night_minor -2400 is accepted and each of its nights bills a negative amount.
33. Do we need a deposit or prepayment when a guest books, and if so how much and when?
34. Nobody has said night_minor must be above zero, so a pitch can be created with a night_minor of 0 or a negative price, and its stays cost that.
35. Is there a cut-off after which a guest can no longer change a booked stay?
36. Nobody has said max_people has a lower or upper limit, so a pitch with max_people 0 or 50 is created.
37. Can reception ever override a limit (a pitch clash, the dog limit, the 28-night maximum, the 365-day window, the 3-day late-entry window), or are these always absolute?
38. Nobody has said a pitch can be taken out of use for repairs or the winter, so a pitch with no bookings stays in the free list.
39. Are there any taxes or local charges, such as a per-person or per-night tourist tax, that must be added to the bill, or are the prices final?
40. Nobody has said a change to night_minor leaves booked stays alone, so the bill of a stay changes when the price of its pitch changes, including a stay already paid.
41. When a guest wants a different pitch, should reception cancel and rebook (so the cancellation rule applies), or should a move keep the existing bill?
42. Nobody has said night_minor must be above zero, so a pitch with a negative price is created and lowers its bills.
43. May reception let a guest leave while `due_minor` is not 0, for example in a billing dispute or when a guest cannot pay, or is the exact-0 rule absolute?
44. Nobody has said a free search can only ask about future nights, so GET /pitches/free for 2020-01-01 to 2020-01-03 lists the pitches free on those past nights.
45. Is there a minimum stay length in some seasons or on some pitch kinds (for example a 7-night minimum in July and August)?
46. Nobody has said `to` must come after `from` in a free search, so with `to` equal to `from` the search lists every pitch big enough, since no night is checked.
47. Are there cases where a guest may leave with money still owed, or where a rule (the dog limit, pitch size, an occupied pitch) may be overridden by a manager, and who approves that?
48. Nobody has said a pitch can be closed for repairs, so a pitch with a broken hookup stays bookable.
49. For the dog limit, does a guest who left early still count for the nights they stayed before leaving, or do they stop counting from the day they left?
50. Nobody has said a free search cannot look further ahead than a booking can start, so a search for 2045 lists free pitches although no stay can start that far ahead.
51. Is the campsite closed on some days or in some seasons (for example winter), so that no stay may start or run on those nights?
52. Nobody has said `people` is required in a free search, so a search without people lists every pitch.
53. Should a leave always be recorded for today, or can reception record a departure for an earlier day it forgot?
54. Nobody has said what a free-pitch search needs, so a search with people=0 returns every pitch.
55. Are dogs allowed in cabins and caravans, or only on tent pitches?
56. Nobody has said a guest may not hold stays on two pitches for the same nights, so one guest can have a cabin and a tent booked for the same week.
57. Should a forgotten departure be handled automatically: when a stay still has status `arrived` after its `to` day has passed, should it stay on the pitch and in `sleeping`, or be treated as left?
58. Nobody has said a free search is limited to the same days as a booking, so a search for nights in 2019 or in 2080 is answered.
59. How should a fraction of a cent from the 30% July and August surcharge be rounded: up, down, or to the nearest cent?
60. Nobody has said a search range must contain a night, so a search with `to` equal to `from` returns every pitch big enough.
61. When a stay is changed, may its `to` be moved to a day before today, and do the booking rules (from today on, the 365-day window, the 3-day late entry) apply to nights added by the change?
62. Nobody has said how many stays one guest may hold, so one guest can book every free pitch for a whole season.
63. When a cancel, change or other call leaves us owing the guest money, should the system record a refund itself, or must reception always refund at the desk?
64. Nobody has said what an Idempotency-Key does, so a booking sent again with the same key while the first stay is booked is refused for its dates, and the guest sees an error for a stay that exists.
65. Are the prices and bill amounts VAT-inclusive, and must any tax be shown separately on the bill?
66. Nobody has said a search must start today or later, so a search for dates in the past returns the pitches free then.
67. For reception's late entry of a stay that started up to 3 days ago, does "has not ended yet" mean the `to` day is after today, so that a stay whose `to` is today can no longer be typed in?
68. Nobody has said a booking needs a payment, a deposit, or confirmation by a date, so a stay booked for next year with nothing paid holds its pitch until it is cancelled.
69. Does a child pay anything at a certain age? Are infants free, and do they count toward `max_people`?
70. Nobody has said how long an Idempotency-Key is remembered, so a booking sent again with the same key after its first stay was cancelled is booked as a new stay.
71. Is there any charge or discount not listed in the brief, such as a deposit, a long-stay discount, or a cleaning fee?
72. Nobody has said a search has a longest range, so a search covering a whole year returns the pitches free on all its nights.
73. May the `night_minor` of a pitch or the July/August surcharge change over time, and if so, should stays already booked keep the price they were booked at?
74. Nobody has said how long an Idempotency-Key on a stay is remembered, so a repeat of the same request is treated as a new request.
75. Does a child count toward `max_people` and toward the `people` value in the free-pitch search, the same as an adult?
76. Nobody has said a payment's Idempotency-Key is checked, so a payment sent twice with the same key is written down twice.
77. Which children pay the child price: is there an age below which a child pays nothing or a different amount, and does a baby count toward the people limit of a pitch?
78. Nobody has said what the Idempotency-Key does on a stay, so a repeat of the same request is refused as a clash with the stay already booked.
79. Can a pitch be taken out of service for maintenance or a closed season, and if so, what happens to stays already booked on it?
80. Nobody has said what happens when an Idempotency-Key on a stay is sent again with a different body, so the second body is booked as a new stay if its pitch is free.
81. When 30% of a pitch's night price is not a whole number of cents, should the amount be rounded up, down, or to the nearest cent?
82. Nobody has said a deposit is due at booking, so a new stay has due_minor equal to its total and nobody has to pay to hold it.
83. Is there a closed season, or dates when no stays may be booked, such as the winter months?
84. Nobody has said the Idempotency-Key does anything on a payment, so the same key sent twice records the payment twice.
85. Do children count toward a pitch's `max_people`, and do they count toward the `people` in the free-pitch search?
86. Nobody has said an Idempotency-Key on a payment must be honoured, so the service ignores the key and a retried payment is recorded twice.
87. May a dog stay on any kind of pitch (tent, caravan, cabin), or are dogs not allowed in some of them?
88. Nobody has said a guest must pay before arriving, so a guest with nothing paid is recorded as arrived and owes the full total at the desk.
89. Can a pitch be taken out of use for repairs or the season without a stay, and should it then be left out of the free-pitch search?
90. Nobody has said a stay must have a guest, so reception can book a stay without a guest_id and it is stored with no guest.
91. Do infants or very young children pay anything or count toward `max_people`, and is there an age limit for a child?
92. Nobody has said guest_id must belong to a guest, so reception can book a stay for a person whose role is reception.
93. Can one guest hold two stays at the same time, for example one caravan and one tent for the same family?
94. Nobody has said whether the prices include VAT, so the bill adds no tax to any of its three parts.
95. If a pitch's price changes, should bookings already made keep the old price or take the new one?
96. Nobody has said the guest of a stay must have role guest, so reception can book a stay for a receptionist.
97. How should the 30% July/August surcharge be rounded when it gives a fraction of a cent?
98. Nobody has said children cannot be a negative number, so a stay with children -3 is saved and its people_minor falls by 900 a night.
99. Can reception book a stay for a person whose role is `reception`, or only for people with role `guest`?
100. Nobody has said there is a tourist tax per adult per night, so none is added to people_minor.
101. Can one guest hold two or more stays at the same time, for example two pitches for one family group?
102. Nobody has said a guest cannot have two stays on the same nights, so a guest can hold two stays on two pitches for the same nights.
103. Does a second tent add capacity to the pitch, or do the people in a stay still have to fit in `max_people` even with a second tent?
104. Nobody has said small children pay nothing, so every child counted in a stay pays 300 a night, including a baby.
105. When reception creates a guest whose name already exists, should the system refuse, warn, or allow it?
106. Nobody has said an age for children, so a baby counts as a child and pays 300 a night, the same as a child of twelve.
107. For a stay that reception types in late, is a stay whose departure day is today still open, so that reception may enter it?
108. Nobody has said how many stays a guest can hold, so a guest can book without limit.
109. Must pitch names be unique, and how should the alphabetical order of pitch names be decided: is it case-insensitive, how are accents handled, and should "Pitch 2" come before "Pitch 10"?
110. Nobody has said which pitch kinds take a dog, so a dog can be booked on a cabin.
111. How is access removed or reset: can a receptionist be deactivated or get a new `api_key`, and can a guest get a new `api_key` if they lose it?
112. Nobody has said there is a discount for long stays, so a 28-night stay pays 28 full nights.
113. When the 4-dog limit is checked for a stay typed in late, should nights that have already passed count?
114. Nobody has said a deposit is due when booking, so a stay is booked with nothing paid.
115. In what order should a guest see their stays, and should a guest see past stays (`left`) as well as current and future ones?
116. Nobody has said which pitches have electricity, so electricity can be booked on a tent pitch and costs 500 a night.
117. Can a guest or receptionist be renamed or deleted, and what should happen to their stays if they are?
118. Nobody has said there is any other high season, so a stay over Christmas or Easter pays the normal night price.
119. Should a dog on a stay that has since left still count on the nights that stay covered before the guest left, when a new stay is checked?
120. Nobody has said when the campsite is closed, so a stay can be booked for any night, including 25 December.
121. When a receptionist leaves the business, should their `api_key` be disabled, and who is allowed to do that?
122. Nobody has said an arrived stay must be left once its last night has passed, so it stays arrived and blocks arrivals on its pitch.
123. How long must guest names, stays and bills be kept, and must a guest's personal data be erasable on request?
124. Nobody has said how the 30% in July and August is rounded, so the service cuts off the fraction: a night of 2401 costs 3121 in July.
125. Is a dog allowed in cabins and caravans as well as on tents, or only on some kinds of pitch?
126. Nobody has said children cannot be a negative number, so a stay with -2 children is booked and lowers its bill.
127. Can a guest's name or other details be corrected after creation, and who may do it: reception, the back office, or the guest?
128. Nobody has said a guest who leaves after the day `to` pays for the extra nights, so the bill stays the same.
129. For `GET /pitches/free`, should the booking rules (no past day beyond the 3-day allowance, at most 365 days ahead, at most 28 nights) apply to the search too, or should it return free pitches for any dates given?
130. Nobody has said which pitches have electricity, so a guest can book electricity on a tent pitch and pays 500 a night for it.
131. Should `sleeping` for a past day include stays that have since left, given that the day page counts only booked and arrived stays?
132. Nobody has said a dog is not allowed in a cabin, so a dog can be booked for a cabin.
133. May reception create two guest records for the same person, or should a duplicate be prevented, and how should it be recognised?
134. Nobody has said a guest must pay before arriving, so a guest can arrive while due_minor still equals the full total.
135. Are pitch names unique? If two pitches share a name, how should they be ordered in the day lists?
136. Nobody has said a guest may hold only one stay at a time, so a guest can book two pitches for the same nights and pays for both.
137. Should reception be able to see one guest's stays, including cancelled ones, in a single list?
138. Nobody has said extras cannot be added after arrival, so a dog can be added to an arrived stay at the desk.
139. May one guest hold stays on two different pitches at overlapping dates?
140. Nobody has said how to round the 30% summer surcharge, so a night on a pitch of 2401 cents in July costs 3121 cents and the fraction is dropped.
141. Should `sleeping` on the day page be one number (adults and children together) or two numbers, one for adults and one for children?
142. Nobody has said a guest's open bookings are limited, so a guest can book every pitch for a whole year.
143. For a stay whose `from` is already in the past, may a change move its `from` to another earlier day, or may it only keep the `from` it had?
144. Nobody has said a booked stay whose `from` has passed becomes a no-show, so it stays booked, keeps its pitch blocked and counts in sleeping.
145. Should a change that moves `to` of an arrived stay to today or earlier count as the guest leaving, or should it be refused so that only the leave call can end the stay?
146. Nobody has said a payment must be above zero, so a payment of -500 is recorded and lowers paid_minor by 500.
147. Must a departure be recorded for today, or can reception record a departure for an earlier day, such as the day the guest actually left?
148. Nobody has said a payment is returned when a guest cancels early, so after a free cancellation the guest's due_minor is negative and no money goes back.
149. For a cancellation or change of a stay that already has payments, should the system refuse the change if the bill would drop below what has been paid, or allow it and leave the difference owed to the guest?
150. Nobody has said a changed stay cannot end before today, so an arrived stay can be shortened to a `to` in the past.
151. Nobody has said a payment or refund needs a method or a reason, so the service records only the amount, with no cash, card or deposit mark.
152. Nobody has said what happens to money paid above the cancellation fee, so a guest who paid 20000 and cancels late keeps due_minor at -17600 and gets nothing back.
153. Nobody has said a guest cannot leave after `to`, so a guest can leave on a later day and the nights after `to` are not billed.
154. Nobody has said money a guest has paid above the cancellation fee is refunded when a stay is cancelled, so due_minor stays below zero until reception refunds it.
155. Nobody has said a shortened stay returns the difference, so a guest who paid for five nights and changes the stay to two keeps the excess as a negative due_minor.
156. Nobody has said a payment must be above zero, so a payment of -500 is accepted and raises due_minor.
157. Nobody has said what happens to a booked stay whose days have all passed without arrival, so it stays booked, is never charged, and appears in no list.
158. Nobody has said a cancelled stay can be restored, so a stay cancelled by mistake stays cancelled and its pitch can be sold to someone else.
159. Nobody has said a payment records how it was paid, so cash and card payments are written down the same way.
160. Nobody has said how many stays a guest list returns at once, so a guest with 300 stays receives all 300, past and future, in one response.
161. Nobody has said a changed stay cannot end before today, so reception can shorten an arrived stay so that it ends yesterday.
162. Nobody has said a payment records who took it or when, so the service keeps only the amounts.
163. Nobody has said a day page can be asked for a past day, so GET /days/2019-01-01 lists the booked stays that started that day as arrivals.
164. Nobody has said a departure cannot be recorded after `to`, so a guest who stays a week longer is recorded as left, and the extra nights are not charged.
165. Nobody has said a bill can have a discount, so a 28-night stay pays the full price.
166. Nobody has said a stay can only be cancelled before its first night, so a stay whose last night has passed can be cancelled and bills one night_minor.
167. Nobody has said whether an early departure changes `to`, so the stay keeps its original `to`, and the bill charges the nights after the departure.
168. Nobody has said children of any age are free, so a baby pays 300 a night in people_minor.
169. Nobody has said a stay ends by itself on `to`, so a guest who is never recorded as leaving stays arrived and blocks the pitch for every later arrival.
170. Nobody has said a local tourist tax is added, so none is added to the total.
171. Nobody has said what happens to a booked stay that nobody arrives for, so after its `to` it stays booked, counts as sleeping on its nights, and its full total stays due.
172. Nobody has said how the 30% surcharge is rounded, so any fraction of a cent is cut off.
173. Nobody has said a payment records who wrote it down or when, so nothing shows which receptionist took a payment or on which day.
174. Nobody has said the guest list is paged or limited in time, so a guest with many past stays receives all of them in one reply.
175. Nobody has said an amount must be above zero, so a payment of 0 or of -500 is written down as it is.
176. Nobody has said a cancelled stay is refunded automatically, so money already paid stays on the bill until reception refunds it.
177. Nobody has said how many stays GET /stays returns, so a guest sees every stay since their first, however old.
178. Nobody has said a guest who owes money on one stay is barred from booking, so that guest can still book new stays.
179. Nobody has said the guest_id of a booking must be a person with role guest, so reception can book a stay for a receptionist's person record.
180. Nobody has said an arrival time is recorded, so a guest arriving at 23:00 and one arriving at 08:00 look the same.
