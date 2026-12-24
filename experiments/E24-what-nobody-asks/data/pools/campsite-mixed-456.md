1. When a guest with a `booked` stay never arrives and never cancels, should the stay stay `booked` and keep blocking the pitch and using up dog places indefinitely, or should it be cancelled automatically, and if so, when, and with which bill?
2. Nobody has said a guest's name must be unique, so reception can create two guests called "Anna Smith", each with its own api_key and its own stays.
3. When a cancellation or a shortened stay leaves us owing the guest money, should the system refund it automatically, or should reception refund it by hand at the desk?
4. Nobody has said when the campsite is closed, so a stay can be booked for a night in January.
5. If a guest is still marked as arrived after their last night and no departure has been recorded, should the pitch stay blocked for new bookings, and should the bill stop at the booked end day?
6. Nobody has said a person needs a name, so reception can create a person with an empty name.
7. If a guest is still `arrived` after the day `to`, should they be charged for each extra night, and at what rate, given the bill only covers the nights from `from` to `to`?
8. Nobody has said a guest needs a phone number or email, so a guest is stored with a name and a role only, and the campsite has no way to reach them.
9. If a stay starts in July or August but its nights span other months, is the one-night cancellation fee charged at the 30% July/August price?
10. Nobody has said a pitch can be closed for repairs or taken out of use, so a pitch can be booked for every night of the year.
11. What should happen to a booked stay whose first day has passed but where the guest never arrived (a no-show)? Should it keep blocking the pitch, be charged, or be cancelled automatically, and after how long?
12. Nobody has said two people may not share a name, so reception can create two guests called "Smith", and the service tells them apart only by id.
13. If an `arrived` guest has not left after `to` and owes money, so the pitch cannot be freed, what should reception do: record a payment, change the stay's dates, or something else?
14. Nobody has said a person can be removed or deactivated, so a former receptionist's api_key keeps working.
15. When the 30% July/August surcharge gives a fraction of a cent, should it round up, round down, or round to the nearest cent?
16. Nobody has said a pitch's price or size can change after it is created, and there is no way to change them, so a pitch keeps its first night_minor and max_people forever.
17. Can a guest change their dates or extras for free at any time, or do changes close to the arrival day carry a fee?
18. Nobody has said a key stops working when its person leaves, so a former receptionist keeps reception access with the key they were given.
19. If a guest cancels after the free window and had already paid more than the cancellation fee, should the difference be refunded automatically, or should reception refund it by hand through payments?
20. Nobody has said a lost api_key can be replaced, so a guest who loses their key has to be created again as a new person, with no link to their old stays.
21. What happens to a booked stay whose guest never arrives and never cancels: is it kept as booked, cancelled automatically, or marked as a no-show, and is the whole stay billed or only one night?
22. Nobody has said a pitch name must be unique, so two pitches can both be called "A1".
23. A guest with an amount still due cannot leave, so the pitch stays blocked. Must the guest pay first, or can someone write off the balance? If a write-off is allowed, who may do it?
24. Nobody has said a key expires or is replaced, so a guest's api_key works forever.
25. Should the cancellation fee (one night of `night_minor`) get the 30% July and August surcharge when the night it refers to falls in July or August?
26. Nobody has said a person's name can be corrected, so a misspelt name stays misspelt, since there is no call to change a person.
27. When a guest is still arrived after their `to` day and the pitch is needed by someone else, what should reception do: extend the stay, move the guest, or let them leave without paying in full, and who approves that?
28. Nobody has said max_people must be above zero, so a pitch with max_people 0 is accepted and fits nobody.
29. If a receptionist types a payment larger than the amount due, or a refund larger than what we owe the guest, or an amount of zero or less, should the system refuse it or accept only the maximum?
30. Nobody has said a pitch name must be unique, so the back office can create two pitches both called "A1".
31. If you change a pitch's `night_minor` later, should bills of stays already booked keep the old price, or move to the new one?
32. Nobody has said guest_id must belong to a person with role guest, so a stay can be booked for a receptionist.
33. When a guest owes money at departure and cannot pay, may reception write off the balance or record a debt, or must the guest always pay in full before leaving?
34. Nobody has said night_minor must be above zero, so a pitch with a night price of 0 is accepted.
35. For a cancelled stay, what should the bill show? Should all amounts be zero after a free cancellation, and after the seventh day should only the one-night price appear in pitch_minor?
36. Nobody has said a smallest or largest max_people, so the back office can create a pitch with max_people 0 that nobody can book, or one with 500.
37. Should `sleeping` be one number (adults and children added together), or two numbers (adults and children)?
38. Nobody has said reception must give a guest_id, so reception can book a stay with no guest, and it is returned with a null guest_id.
39. When a guest leaves before `to`, should the stay's `to` and `nights` fields change to show the shorter stay, while the bill still charges the original nights?
40. Nobody has said a guest's name must be unique, so two guests with the same name can both be created.
41. What age counts as a child, and does a baby or toddler pay anything?
42. Nobody has said a smallest or largest night_minor, so the back office can create a pitch that costs 0 or a negative amount per night.
43. For a past day, should `sleeping` still count `left` stays for the nights those guests actually stayed, so that past days show the real numbers?
44. Nobody has said children under some age pay less, so a baby counted as a child pays 300 a night in people_minor.
45. Is UTC the right definition of "today" for our campsite, given that a guest booking or cancelling late in the local evening may already be on the next UTC day?
46. Nobody has said a guest must have any contact details, so a guest is stored with a name and a role only.
47. Do children count toward the max_people of a pitch, and toward the number of people in a free-pitch search?
48. Nobody has said a pitch can be closed for repairs or for the winter, so a pitch that is out of use stays in the free search and can be booked.
49. Do children count toward a pitch's `max_people`, and toward the `people` value in the free-pitch search?
50. Nobody has said a pitch's night price must be above zero, so a pitch with night_minor 0 or -500 is created, and its stays cost nothing or are credited.
51. Can a booked stay be changed or shortened at any time without charge, or should a change made inside the 7-day window cost the same as a cancellation?
52. Nobody has said a receptionist can lose access, so someone who has left reception keeps the same api_key and can still log in.
53. When the 30% July and August surcharge leaves a fraction of a cent, should we round up, round down, or round to the nearest cent?
54. Nobody has said which pitches have electricity, so a guest can book electricity on a tent pitch that has none and pays 500 a night for it.
55. Is there an age below which a child is free, or does not count toward `max_people`, or is not charged at all?
56. Nobody has said a pitch name must be unique, so two pitches can both be called "A3".
57. For an arrived stay, can `from` be changed, and can `to` be moved earlier than today to end the stay without a leave call?
58. Nobody has said a lost guest api_key can be replaced, so there is no way to give a guest a new key.
59. Should `sleeping` be one total of adults and children together, or two separate numbers, one for adults and one for children?
60. Nobody has said which pitches may take a dog, so a dog can be booked on a caravan pitch or a cabin.
61. How should the 30% surcharge be rounded when it gives a fraction of a cent (for example on a pitch of 2399)?
62. Nobody has said a pitch needs room for at least one person, so max_people 0 or -2 is accepted, and no stay fits on that pitch.
63. For the limit of 4 dog stays per night, should a stay that has already left still count against that limit for the nights it was on the site before it left?
64. Nobody has said how many stays a guest may hold at once, so one guest can book every pitch for the whole season.
65. After a guest leaves early, should `nights` show the nights booked (from to to) or the nights actually stayed?
66. Nobody has said a longest search range, so a search over ten years checks every night of those ten years and returns the pitches free on all of them.
67. Can the `from` of an `arrived` stay be moved, and if so, which date rules apply: the rules for a new stay, or only the rules for a stay that is already in progress?
68. Nobody has said a pitch can be closed for repairs or for the winter, so every pitch stays open for booking on every date.
69. Is the limit of 4 dog stays a hard limit, or can a manager override it for a particular night?
70. Nobody has said a guest may not hold two stays on the same nights on different pitches, so one guest can hold two pitches for the same nights.
71. For a stay that has already arrived, which dates and extras may be changed? Can its end day be moved to before today, and can its start day be changed?
72. Nobody has said a search day must be today or later, so a search for a night last year returns the pitches that were free then.
73. Can a `PUT` shorten an `arrived` stay so that it ends before today, and is that the way an early departure should be recorded, instead of the leave call?
74. Nobody has said which pitches have electricity, so every pitch, tent or caravan, can book electricity.
75. Are dogs allowed in cabins and caravans, or only on tent pitches?
76. Nobody has said a deposit is due when a stay is booked, so a stay is booked with nothing paid and nothing held.
77. For a guest who left early, should their dog count toward the limit of four dogs on the nights they actually stayed, or should the whole stay drop out of the count?
78. Nobody has said a smallest number of people for a search, so a search with people=0 returns every pitch.
79. Can a guest leave on the same day they arrived, and does that free the pitch for new bookings from that day?
80. Nobody has said which pitches take dogs, so a dog can be booked on a cabin.
81. Are there tent or caravan pitches without an electric hookup, so that the electricity extra cannot be booked on them?
82. Nobody has said a guest must have paid anything before arriving, so a guest can arrive with nothing paid and the arrival is recorded.
83. Does a second tent add to the number of people a pitch can hold, or does max_people stay the same?
84. Nobody has said how many stays one guest may hold at once, so one guest can book two pitches for the same nights.
85. On which pitch kinds may a guest have a dog: all of them, or only some?
86. Nobody has said the campsite has days when it is closed, so a stay can be booked for 25 December.
87. Are infants free of charge, and do they count toward `max_people` and the people of a stay?
88. Nobody has said what happens when a guest never comes, so a booked stay stays booked, keeps its pitch blocked, and its full bill stays due until someone cancels it.
89. Can one guest hold more than one stay at the same time, for example on two different pitches?
90. Nobody has said that reception must book for a person with role guest, so reception can book a stay for the id of a receptionist.
91. On which pitch kinds is electricity available: all of them, or only some (for example, not on tent pitches without a hook-up)?
92. Nobody has said there is a minimum stay in July or August, so a guest can book a single night on 14 August.
93. At what age does a child become an adult for pricing and for capacity?
94. Nobody has said a guest who is still on the pitch after `to` pays for the extra nights, so the bill stays as it was and the leave is recorded for any later day.
95. If a guest needs a different pitch, should we cancel and rebook, with the cancellation charge applying, or is there a free move?
96. Nobody has said what a repeated booking with the same Idempotency-Key returns, so the repeat is refused because the pitch is already taken, and the first stay is not returned.
97. Does a second tent add people to a pitch's capacity, or do the people of a stay still have to fit in `max_people` alone?
98. Nobody has said one guest cannot hold two stays on the same night, so one guest can book pitch 3 and pitch 7 for the same nights.
99. Should `sleeping` be one total of adults and children together, or should adults and children be counted separately?
100. Nobody has said a change that shortens a stay carries a fee, so a guest can drop nights the day before arrival and pay nothing extra.
101. How do we take a pitch out of use for repairs or flooding, and should that block bookings for the affected dates?
102. Nobody has said children cannot be a negative number, so a stay with -2 children lowers the bill by 600 a night.
103. For a back-dated stay, is a stay whose `to` is today still "not ended", so that reception may type it in?
104. Nobody has said what happens to a booked stay whose `from` day has passed with no arrival, so it keeps its pitch blocked for its nights, and its status stays `booked`.
105. Do any taxes apply to our bills, such as VAT or a tourist tax, or are the prices already inclusive? In which currency are the amounts paid?
106. Nobody has said what happens to money already paid when a changed stay becomes cheaper, so the guest is left owed money and nothing refunds it by itself.
107. How do we stop a former receptionist or guest from using their key, and what happens if a guest loses theirs?
108. Nobody has said which age counts as a child, so a baby counted as a child pays 300 a night.
109. May one guest hold two overlapping stays on different pitches at the same time?
110. Nobody has said what a no-show pays, so a stay that nobody comes to is billed its full total.
111. Is any deposit or payment due when a stay is booked, or is all money paid at the desk?
112. Nobody has said what happens to money already paid when a stay is cancelled after the free days, so paid_minor stays as it was and the excess shows as negative due.
113. Should the free-pitch search for guests apply the same date rules as booking (from today, within 365 days, at most 28 nights), or show every free pitch for any dates?
114. Nobody has said a lower price for a long stay, so a stay of 28 nights pays the full night price every night.
115. Must the `guest_id` that reception gives on a booking be a person with the role `guest`, or can it be any person?
116. Nobody has said what the Idempotency-Key on a stay does, so the service ignores it, and a retry of the same request is a new booking request, refused if it overlaps the first.
117. Can a guest hold two stays that overlap in time on different pitches, and can a guest with an unpaid bill from an earlier stay make a new booking?
118. Nobody has said a minimum stay applies in July and August, so a one-night stay is accepted in the peak weeks.
119. Can two pitches have the same name?
120. Nobody has said a lower price in quiet months, so a stay in January pays the full night price.
121. When the back office calls `GET /stays`, which stays should it see: all of them, or none?
122. Nobody has said what the Idempotency-Key on a payment does, so a retry of the same payment with the same key records the payment a second time.
123. For reception back-typing a stay that is still going: does a stay whose `to` is today count as already ended, so that it cannot be typed in?
124. Nobody has said a payment must be above zero, so a payment of -500 is accepted and lowers paid_minor.
125. How should pitch names sort? Should "Pitch 2" come before "Pitch 10", and are capital letters treated the same as small ones?
126. Nobody has said what happens to money already paid when a stay is made shorter, so the paid amount stays, due becomes negative, and the guest cannot leave until a refund is written.
127. Can a pitch be taken out of use for a while (repairs, a closed season) without being deleted, and what should happen to stays already booked on it?
128. Nobody has said a change has a deadline, so a guest can change a stay that starts tomorrow to any other dates, for free.
129. Are there days when the campsite is closed, when no stay may start or run?
130. Nobody has said a payment or refund must record who took it, so a refund is written down with no receptionist name or time.
131. Are dogs allowed on every kind of pitch, including cabins?
132. Nobody has said a guest must pay anything before arriving, so a guest with nothing paid is recorded as arrived.
133. Can a guest with an unpaid balance on an earlier stay book again, or arrive again, until that balance is cleared?
134. Nobody has said what happens to money already paid when a change shortens a stay, so the bill shows a negative due_minor, and nothing is paid back.
135. Besides July and August, are there other price periods, such as Easter, Christmas or bank holidays, with different prices?
136. Nobody has said a refund needs a reason, so the desk can refund any amount up to what is owed with no reason written.
137. Can reception type in a stay whose last night was yesterday, or only one whose last night is today or later?
138. Nobody has said a guest who stays past `to` pays for the extra nights, so the nights after `to` are not charged and the bill stays the same.
139. If a guest or receptionist loses their `api_key`, how should it be replaced, and can a person's name or role be changed?
140. Nobody has said a changed stay may not end in the past, so guest or reception can move the `to` of an arrived stay to a day that has already gone.
141. When a pitch's price changes, should the bills of stays already booked change too, or keep the old price?
142. Nobody has said how long a repeated payment request is recognised, so the same payment sent again a week later is recorded a second time.
143. In what order should a guest's list of stays be shown?
144. Nobody has said an arrived stay ends when its `to` day has passed, so it stays arrived and blocks its pitch against any new arrival until someone records the leave.
145. When a receptionist leaves, should their key stop working at once?
146. Nobody has said what happens to money paid when a stay is cancelled free of charge, so the cancelled stay shows a negative due_minor, and nothing is paid back.
147. Do we need to take a pitch out of service for maintenance on certain dates, and should that block bookings on it?
148. Nobody has said a guest_id must belong to a person with role guest, so reception can book a stay for a receptionist's id.
149. Should reception be able to create two people with the same name, or should it be stopped or warned, since the system has no other way to tell guests apart?
150. Nobody has said a booked stay ends when its `to` day has passed without an arrival, so it stays booked and its bill keeps every night as due.
151. Must pitch names be unique, and in what order should two pitches with the same name appear on the day page?
152. Nobody has said what happens to money paid above the one-night charge when a stay is cancelled late, so the guest is owed the difference, and nothing pays it back.
153. How should pitch names be sorted in the day lists: ignoring capital letters, and with numbers in their natural order (so "Pitch 2" comes before "Pitch 10")?
154. Nobody has said a tourist tax or VAT applies, so none is added to any bill.
155. If reception types a payment or refund by mistake, how should it be corrected: by a reversal, by a refund, or not at all?
156. Nobody has said a payment must be more than zero, so a payment of -5000 is accepted and lowers paid_minor.
157. Should reception be allowed to waive a cancellation fee or any other charge, and if so, should that need the back office's approval?
158. Nobody has said a bill must be paid before arrival, so a guest with a due_minor of 8200 can arrive, and the stay is recorded as arrived with the whole bill open.
159. If a guest loses their `api_key`, should it be reissued, and how do we remove a guest or receptionist who no longer has access?
160. Nobody has said a discount exists for children, long stays or regular guests, so every bill is at full price.
161. Before creating a guest, must reception search for an existing guest, and should two guests with the same name be allowed?
162. Nobody has said a refund must be more than zero, so a refund of -5000 is accepted and raises the amount due.
163. Are there any exceptions to the 28-night limit or the 365-day limit, for example for seasonal caravans?
164. Nobody has said what happens when a guest is still on the pitch after `to`, so the stay stays `arrived`, the extra night is not billed, and the next guest cannot arrive on that pitch.
165. How long do we keep guest records after their stays, and must we delete a guest's data when they ask us to?
166. Nobody has said an age limit applies to children, so a baby pays 300 a night in people_minor like any other child.
167. Does the back office need list views, such as all stays on a pitch or all stays in a period, beyond what reception can see?
168. Nobody has said that money paid is given back when a stay is cancelled, so a guest who paid 8200 and cancels in the free window is owed 8200 until reception writes a refund.
169. In what order should a guest see their own stays in the list, and should past stays be shown alongside current and future ones?
170. Nobody has said the departure day is stored, so a left stay drops out of the sleeping count for every night, including nights already spent.
171. Nobody has said which pitches have an electricity connection, so electricity can be booked on every tent and caravan pitch.
172. Nobody has said what a repeated payment with the same Idempotency-Key does, so a repeat is recorded a second time.
173. Nobody has said a long stay costs less, so a 28-night stay pays the full nightly rate on every night.
174. Nobody has said dogs are kept off cabins, so a dog can be booked into a cabin.
175. Nobody has said how far back a day page goes, so GET /days/1990-01-01 answers with a page like any other day.
176. Nobody has said there is a tourist tax or VAT, so the bill has no tax line, and total_minor is the sum of the three parts only.
177. Nobody has said how a surcharge that is not a whole number of cents is rounded, so a night_minor of 2333 is billed 3032 in July and August.
178. Nobody has said a guest with an unpaid bill from an earlier stay cannot book again, so a guest who left owing 4000 can book a new stay.
179. Nobody has said how to round the 30% rise when it leaves a fraction of a cent, so the service cuts the fraction off.
180. Nobody has said a free search needs at least one person, so a search with people=0 returns every pitch.
181. Nobody has said a payment must be above zero, so a payment of -500 is recorded and lowers paid_minor.
182. Nobody has said the free search needs `to` after `from`, so when `to` is before `from` every pitch is returned because no night is checked.
183. Nobody has said how a payment was made, so the service stores only the amount, not whether it was cash, card or transfer.
184. Nobody has said a free search may not be made for a past day, so it answers for nights that have already passed.
185. Nobody has said which receptionist took a payment, so no record shows who took it.
186. Nobody has said a second tent needs room of its own, so a second tent adds nothing to the people limit of a pitch.
187. Nobody has said a refund needs a reason, so a refund is recorded with none.
188. Nobody has said an arrived stay keeps its `from`, so the `from` of a stay that has arrived can be moved to a day in the future while the guest is on the pitch.
189. Nobody has said payments are listed, so the bill shows only totals, and there is no history of payments.
190. Nobody has said an arrived stay's `to` may not be moved to a day already past, so the stay can end before today while the guest is still on the pitch.
191. Nobody has said in what order a guest's stays come, so GET /stays lists them in an order the service does not set.
192. Nobody has said a booking for today has a cut-off time, so a booking for tonight is accepted at any hour.
193. Nobody has said people is required on the free search, so GET /pitches/free without people lists every pitch.
194. Nobody has said children must be zero or more, so a stay with children -1 is accepted and lowers the people count and the bill by 300 a night.
195. Nobody has said from must be before to on the free search, so from 2031-05-14 to 2031-05-10 lists every pitch as free.
196. Nobody has said a guest may not read a cancelled stay by its id, so a guest can still open a cancelled stay by its id.
