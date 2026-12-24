1. The brief never says how long storage is free after a parcel is left: what is the first `free_until`, counted from which moment, and is it the same for every parcel and every town?
2. Nobody has said that a person's name may not be empty, so a courier can be created with an empty name.
3. How long is the free storage period, and is it counted from `left_at` or from `announced_at`? The brief says storage is free until `free_until`, but not what the first `free_until` is.
4. Nobody has said a person's name must be unique, so a second person with the same name is created without any warning.
5. When a parcel is left in its door, how long is it free to store? Is that period the same for every size, every locker and every neighbour?
6. Nobody has said that a person's name must be filled in or unique, so a person can be created with an empty name, and two people can share one name.
7. Is a late fee charged only when the neighbour picks the parcel up, or does it build up day by day while the parcel waits, and then when does `late_fee_minor` change?
8. Nobody has said that two people may not share a name, so two couriers called "Ana" can exist side by side.
9. Is the late fee charged only at pickup, or does it build up each day while the parcel waits and come off the neighbour's balance before pickup?
10. Nobody has said how a person is deactivated, so a courier who has left us keeps their api_key and every courier call with it still works.
11. When does a late fee become the neighbour's debt: each day as it passes (so their balance drops while the parcel waits), or only when the parcel is picked up or returned? Does that answer also decide whether the 1000-cent limit for new parcels includes late fees not yet charged?
12. Nobody has said that a person can be removed or switched off, so a courier who has left us keeps their api_key and can keep announcing parcels.
13. Is there a cap on late fees, for example after a certain number of days, or do they keep growing until the parcel is picked up or returned?
14. Nobody has said how a person who leaves us is shut out, so their api_key keeps working for every call.
15. Do late fees stop at some point, for example when the courier takes the parcel back or when the 7-day return window opens?
16. Nobody has said how a lost api_key is replaced, so a person who loses their key has no way to get a new one.
17. When the courier takes a parcel back, what happens to the late fees the neighbour already built up during the seven days: are they kept, or waived because the returned parcel costs no late fee?
18. Nobody has said that an api_key can be replaced, so a key that has leaked works for as long as the person exists, and nothing can stop it.
19. When nobody picks up a parcel, is its return automatic once 7 days have passed, or must the courier take it back, and what happens if they never do?
20. Nobody has said how a lost api_key is replaced, so the key given at creation is the only key the person will ever have.
21. When a courier takes a parcel back, is the price they paid at announcement refunded to them, or do they lose it?
22. Nobody has said a payment can be given only once, so the same payment request sent twice adds the amount twice to the balance.
23. When the courier takes a parcel back, is the courier's price refunded, or kept?
24. Nobody has said a minimum or a maximum for `amount_minor` in a payment, so a payment of 0 cents is accepted, and so is one of a billion cents.
25. When a parcel is taken back, does the courier get any part of the price they paid at announcement back?
26. Nobody has said that a payment cannot be repeated, so the same payment of 2000 sent twice adds 4000 to the balance.
27. After 7 days past `free_until`, does a parcel go back to the courier automatically, or only when the courier takes it back?
28. Nobody has said a payment must be more than zero, so a payment of 0 is accepted and changes nothing.
29. Is there a maximum late fee for one parcel, in days or in cents? Or does it keep growing until the parcel is picked up or taken back?
30. Nobody has said that payments are kept as a record, so a payment leaves no trace except the new balance, and nobody can see who typed it or when.
31. What happens to an `announced` parcel that the courier never leaves in a door: is there a time limit after which it is cancelled or its door is released, or does the door stay taken?
32. Nobody has said a largest payment, so the back office can add 100000000 cents to one person in one payment.
33. If a courier retries an announcement after losing the connection, should the second call return the first parcel, or create a second parcel and charge again?
34. Nobody has said a largest payment, so an admin can add any amount, however large, to a balance.
35. If nobody picks up a parcel, must the courier take it back, or should it go back to the courier automatically once the seven days have passed?
36. Nobody has said that a locker name must be unique, so two lockers can have the same name.
37. When a negative payment would take a balance below zero, should the whole payment be refused, or should only the part that fits be paid out?
38. Nobody has said a largest balance a person may hold in credit, so a neighbour can be credited 1000000 cents.
39. Should leave, extend, return and cancel also return the same parcel unchanged when repeated, as pickup does, or should a repeat be refused?
40. Nobody has said a locker must have at least one door, so a locker created with `doors: []` is accepted and can never take a parcel.
41. A parcel picked up exactly at its `free_until`: is that on time or one day late? Is an extension still allowed at exactly `free_until`?
42. Nobody has said how many doors a locker may have at most, or that it needs at least one, so a locker with an empty `doors` list is created and can never take a parcel.
43. May a courier reach exactly −2000 cents, with only the announcement that goes below −2000 refused, and is the check made on the balance after the charge?
44. Nobody has said that a locker's name must be unique, so two lockers called "Market Square" can be created.
45. If a repeated pickup arrives from a different neighbour, or with a different `at`, is it still the same pickup?
46. Nobody has said a locker name must be unique, so two lockers can have the same name.
47. The courier may take a parcel back "at least 7 days" after `free_until`. Is exactly seven days after `free_until` enough? Is `free_until` the value after any extension?
48. Nobody has said that a locker can be closed, repaired or removed, so a broken locker keeps taking announcements.
49. Is a neighbour who owes exactly 1000 cents already refused new parcels, and does the same debt rule stop leaving or extending a parcel that was already announced for them?
50. Nobody has said which town a locker is in, so a courier can announce a parcel to a locker in any town.
51. Is the count of wrong codes kept per parcel for all neighbours together, or per neighbour for each parcel?
52. Nobody has said how a door is taken out of service, so a broken door keeps being given to new parcels.
53. In the monthly report, which moment puts a parcel in the month: when it was announced, when it was left, or when it was closed? Please answer for `parcels`, `picked_up` and `returned` separately.
54. Nobody has said that a door can be taken out of use, so a broken door is given to the next parcel that needs it.
55. Is "up to one hour after `announced_at`" still a full refund at exactly 60 minutes, and how is the half refund rounded (for example 125 becomes 62 or 63 cents)?
56. Nobody has said that a locker must have at least one door, so a locker created with `doors: []` is accepted and can never take a parcel.
57. Does a correct code reset the count of wrong codes in a row?
58. Nobody has said a neighbour must have the neighbour role, so a courier can announce a parcel for another courier, or for themselves.
59. In the monthly report, do `picked_up` and `returned` count parcels picked up or returned in that month, or parcels announced in that month that are picked up or returned now?
60. Nobody has said which lockers a courier may use, so a courier can announce a parcel to any of the five lockers.
61. Are any other amounts than the half refund ever rounded, and if so, which ones?
62. Nobody has said a largest number of doors, so a locker created with 500 doors is accepted.
63. During the 30-minute lock, does a wrong code count again and restart the 30 minutes?
64. Nobody has said which locker a neighbour uses, so a parcel can be announced for a neighbour at a locker in any of the five towns.
65. In the monthly report, are parcels still announced or waiting included in `prices_minor` and `late_fees_minor`, given the sums are "as they stand now"?
66. Nobody has said that the neighbour must live in the town of the locker, so a parcel for a neighbour in another town is accepted at any locker.
67. Are the closing hours 23:00 to 06:00 in UTC, or in local time in each town, and do all five towns share one time zone?
68. Nobody has said how a broken door is taken out of use, so a door that is broken keeps being given to new parcels.
69. During the 30-minute lock, can the courier still take the parcel back?
70. Nobody has said how far the `at` of an announcement may be from now, so a parcel can be announced with a time a year in the past or in the future.
71. In the monthly report, does `late_fees_minor` count fees charged during the month, even on parcels announced in an earlier month?
72. Nobody has said that `neighbour_id` must be a person with the role neighbour, so the id of a courier given as neighbour is accepted and the parcel goes to that courier.
73. Is 23:00 itself a closed moment, and is 06:00 itself an open moment?
74. Nobody has said that a locker can be removed or renamed, so a locker created by mistake stays in the system for good.
75. Must the six-digit code be unique among waiting parcels in the same locker, or across all lockers, and what should happen if two parcels get the same code?
76. Nobody has said announcing, cancelling or extending is blocked during the closed hours, so a parcel can be announced at 23:30.
77. Wrong codes: when three wrong codes come in a row for one parcel, do wrong codes from different neighbours count together, or only those from the same neighbour?
78. Nobody has said how far `at` may be from the present, so an announcement dated in 2001 or in 2099 is accepted.
79. Are announcing, extending and cancelling allowed during the closing hours, or only leaving, picking up and taking back?
80. Nobody has said that announcing is closed at night, so a courier can announce a parcel at 23:30.
81. Are the closing hours 23:00 to 06:00 UTC in every town, or does each town have its own local hours?
82. Nobody has said a leave cannot have an `at` before the parcel's `announced_at`, so a parcel can be recorded as left before it was announced.
83. Does a correct code reset the count of wrong codes?
84. Nobody has said that an announcement sent twice is one parcel, so a repeated announcement creates a second parcel and charges the courier again.
85. Is "Sunday" judged in UTC or in the local time of each town?
86. Nobody has said that the `at` of an announcement may not be in the future, so a parcel announced with `at` 2031-01-01 takes a door now.
87. Does the closure also stop announcing, extending and cancelling, or only leaving, pickup and return?
88. Nobody has said a pickup cannot have an `at` before `left_at`, so a parcel can be picked up at a time before it was left.
89. During the 30-minute lock, is a correct code refused? Does a wrong code sent during the lock count toward the count or extend the lock?
90. Nobody has said whether an announcement can be made while the lockers are closed, so a parcel announced at 23:30 is accepted.
91. When a `free_until` lands on a Sunday after an extension, is the 48 hours added first and the Monday move applied after, or is the Monday move applied to the old `free_until` before the 48 hours?
92. Nobody has said how old `at` may be, so an announcement with `at` 2001-01-01 is accepted and its parcel holds a door.
93. Is 23:00:00 itself closed, and is 06:00:00 itself open?
94. Nobody has said how long storage is free after a parcel is left, so its `free_until` stays `null` and it is never late.
95. When the 30 minutes end, does the count start again at zero, or does one more wrong code lock the parcel again at once?
96. Nobody has said how many open parcels a courier may have at once, so the only limit on a courier's announcements is the 2000-cent debt.
97. May a parcel be picked up or extended at exactly its `free_until`, or is that already too late?
98. Nobody has said that `neighbour_id` must belong to a neighbour, so a courier's id sent as `neighbour_id` is accepted as the recipient.
99. How old can an `at` be, and how far ahead of the server clock can it be, before we refuse it?
100. Nobody has said an announced parcel must be left within a set time, so an announced parcel that is never left stays `announced` forever.
101. Does a code sent for a parcel that is not `waiting` (announced, picked up, returned or cancelled) count as a wrong code?
102. Nobody has said whether a courier gets money back when they take a parcel back, so the announcing price stays charged.
103. Are the 3 wrong codes in a row counted for each parcel across all neighbours who try it, or separately for each neighbour?
104. Nobody has said that the same parcel may not be announced twice, so sending the same announcement twice creates two parcels, two doors and two charges to the courier.
105. Must each step's `at` be no earlier than the step before it, for example a leave not earlier than `announced_at`, and what should happen if it is?
106. Nobody has said a courier is refunded when a parcel is returned, so the courier keeps the full price charged at announcing.
107. What makes two pickups "the same"? Same neighbour and code, same time, or any repeat? If the parcel is already picked up and a different neighbour sends the right code, should that be refused, or answered with the parcel as it is?
108. Nobody has said how long storage is free after a parcel is left, so `free_until` is set to the moment it is left, and every parcel costs late fees from the first 24 hours on.
109. Does a wrong code sent during the 30-minute lockout count as another wrong code, and does it restart the lockout?
110. Nobody has said how many parcels a courier may announce in a day, so one courier can fill every free door in the five towns in one morning, limited only by their balance.
111. Should a neighbour be tied to a town or to particular lockers, so that parcels can only be announced to them at lockers in their own town?
112. Nobody has said how many parcels a courier may announce, so a courier can announce without any limit while their balance is above -2000 cents.
113. If a leave, extend, return or cancel is sent twice, should the second one return the parcel unchanged, or be refused?
114. Nobody has said that the `at` of a leave must come after `announced_at`, so a parcel can be left at a time before it was announced.
115. Does a wrong code sent during the closing hours, when pickup is refused anyway, count as a wrong code?
116. Nobody has said how long an announced parcel may wait to be left, so it can hold a door and count toward its neighbour's limit of 5 for months.
117. Can a courier announce a parcel to any neighbour in any town?
118. Nobody has said a waiting parcel must ever be taken back or a late fee capped, so a parcel nobody picks up can stay in its door and its late fee keeps growing by 100 cents a day, forever.
119. Exactly which times are closed: is 23:00 closed and 06:00 open, as the brief reads, with nothing else at those two exact moments?
120. Nobody has said whether an extension can be made while the lockers are closed, so an extension at 23:30 is accepted.
121. Is a correct code accepted at exactly 30 minutes after the third wrong code, or only after that?
122. Nobody has said that the `at` of a leave may not come before `announced_at`, so a leave dated earlier than the announcement is accepted.
123. Can the back office act for a courier or a neighbour, for example cancelling a parcel for a courier, or picking up or returning a parcel for a neighbour who lost the code?
124. Nobody has said who acts when a courier stops working, so the admin cannot take back a waiting parcel from that courier, and only that courier can.
125. Do all five towns' lockers close at the same hours, every day of the year?
126. Nobody has said whether a cancellation can be made while the lockers are closed, so a cancellation at 02:00 is accepted.
127. What counts as "the same pickup" arriving twice: the same neighbour and the same code, and what happens to a repeat that comes after the parcel was taken back or picked up by another neighbour?
128. Nobody has said that extending is closed at night, so a neighbour can extend a parcel at 23:30.
129. Does the limit of 5 parcels for a neighbour count their parcels across all lockers together, or per locker?
130. Nobody has said wrong codes are counted across lockouts, so after each 30-minute lockout a neighbour gets three more guesses at the same parcel, without end.
131. Are announce, cancel and extend also blocked from 23:00 to 06:00, or only leave, pick up and return?
132. Nobody has said a maximum for late fees, so a parcel that is never picked up or returned collects 100 cents for every day late, without limit.
133. Can a parcel be left, picked up or taken back with an `at` earlier than the step before it, for example a leave earlier than the announcement, and should that be refused?
134. Nobody has said that the `at` of a pickup may not come before `left_at`, so a pickup dated before the parcel was left is accepted.
135. When a neighbour owes 1000 cents or more, should that also stop a courier from leaving an already announced parcel for them, or from the neighbour extending a parcel?
136. Nobody has said how many parcels a list returns, so the back office gets every parcel ever announced in one response.
137. Can the back office carry out the steps of a courier or neighbour (leave, pick up, return, cancel, extend), or only its own actions such as creating people, payments and lockers?
138. Nobody has said when a late fee is charged, so it is added to the neighbour's balance only at pickup or return, and a parcel nobody collects shows no debt.
139. Can a parcel for a neighbour go into a locker in any town, or only into lockers in the neighbour's own town?
140. Nobody has said that a neighbour may refuse a waiting parcel, so an unwanted parcel stays in its door until the courier can take it back, 7 days after its `free_until`.
141. Can a neighbour's balance go as far below zero as late fees take it, or is there a lower limit for neighbours too?
142. Nobody has said how the report chooses a month for a parcel, so a parcel announced in May and picked up in June is counted in May.
143. For a cancellation, is a cancel at exactly one hour after `announced_at` still a full refund?
144. Nobody has said that the courier must take a parcel back, so a parcel that nobody picks up and the courier never returns keeps its door forever.
145. Can a neighbour on a parcel be changed after the parcel is announced?
146. Nobody has said how many wrong codes are allowed in total, so a neighbour can keep trying codes forever, three at a time, every 30 minutes.
147. When the office types a negative payment larger than the balance, should it be refused, or taken only down to zero?
148. Nobody has said a status filter must be one of the five statuses, so `?status=lost` returns an empty list instead of an error.
149. When a cancellation gives back half the price, an odd amount (for example 125 cents, half is 62.5) needs a rounding choice. Which cent does the courier get?
150. Nobody has said how wrong codes are counted across parcels, so one neighbour can try three codes on each of a thousand parcels.
151. Can the back office override any rule, such as the courier debt limit, the neighbour debt limit, the 5-parcel limit, the wrong-code lockout or the closing hours?
152. Nobody has said that the neighbour who actually picked up a parcel is recorded, so when another neighbour uses the code, the service keeps no record of who collected it.
153. A half refund on cancellation leaves 62.5, 112.5 and 187.5 cents. Should the courier get the rounded-up cent in that case, or should the office keep it?
154. Nobody has said changes are recorded, so nobody can see who made a payment, who cancelled a parcel or who extended one.
155. Where can an amount with a fraction of a cent come from (payments, prices, refunds, late fees)? For each one, which side is "the customer" for the rounding rule?
156. Nobody has said that a neighbour who owes 1000 cents or more can still extend a parcel, so the extension is accepted.
157. Can the back office cancel, return or correct a parcel on behalf of a courier, and can it reverse a late fee or a payment that was entered by mistake?
158. Nobody has said that a neighbour is told when a parcel is left for them, so a neighbour learns of a parcel only by asking the list.
159. Does "up to one hour after `announced_at`" include a cancellation at exactly one hour?
160. Nobody has said a neighbour who owes us money may not extend a parcel, so an extension is accepted at any balance.
161. When the office types a negative payment that would take a balance below zero, should the whole payment be refused, or reduced so the balance stops at zero?
162. Nobody has said whether the list of parcels is limited in size or split into pages, so a courier with 10,000 parcels gets all of them in one answer.
163. When a courier stops working for us, what happens to their announced and waiting parcels, and to their balance?
164. Nobody has said a largest late fee, so a parcel left unclaimed for a year costs the neighbour 36500 cents.
165. If prices or the late fee change later, do parcels already announced keep the old price and rate?
166. Nobody has said the neighbour is told when a parcel is left, so the service sends them nothing and they learn of it only by asking the list.
167. If a locker reports a step with a time earlier than the previous step for that parcel (for example a pickup before the leave), or a time in the future, should it be refused or accepted?
168. Nobody has said whether an unknown `status` value is refused, so `GET /parcels?status=lost` returns an empty list.
169. When a neighbour stops using the service, what happens to their waiting parcels, and does a balance they owe us stay on the books?
170. Nobody has said when the courier must take back an unclaimed parcel, so a waiting parcel can stay in its door for years.
171. Is an extension refused when `at` is exactly `free_until`, and is a pickup at exactly `free_until` charged a late fee?
172. Nobody has said a locker can be closed at any other time than 23:00 to 06:00, so on a holiday or during repairs it stays open to couriers and neighbours.
173. Is there a limit on how late a locker may report a step, for example a step reported two days after it happened?
174. Nobody has said which month a parcel belongs to in the report, so a parcel is counted in the month it was announced, even when it is picked up in a later month.
175. Can one person be both a courier and a neighbour, or must they have two separate records?
176. Nobody has said that the courier gets money back when a parcel is returned, so the price stays charged to the courier for a parcel that was never picked up.
177. Does "at least 7 days" include a take-back at exactly 7 days after `free_until`?
178. Nobody has said whether late fees already charged are refunded when the courier takes the parcel back, so the neighbour keeps the fees for the days before the return.
179. Can a door be taken out of service (broken, being repaired)? If so, what happens to a parcel that is already in it, and who decides?
180. Nobody has said whether the back office can cancel a parcel, so only the courier who announced a parcel can cancel it, and the back office has no way to undo a courier's mistake.
181. Can a door be taken out of service, for example when it is broken, and what happens to a parcel that is in that door at the time?
182. Nobody has said how many parcels one list returns, so `GET /parcels` for the back office returns every parcel the service has ever held in a single answer.
183. For the monthly report, which time decides the month of a parcel: `announced_at`, `left_at` or `closed_at`?
184. If a courier or neighbour leaves, or a key is lost, how do we end their access? What happens to their waiting parcels and their balance?
185. Should a monthly report for a past month stay fixed once the month is over, or should it change when a parcel later moves on, for example a pickup in the next month?
186. Does the report's `parcels` count include parcels that are still announced or waiting when the report is run?
187. When a step is refused, what must the courier, neighbour or locker be told? For example, is a wrong code different from a lock after three wrong codes, and is closed hours different from owing money?
188. In the monthly report, does a parcel count in the month it was announced, the month it was left, or the month it was closed?
189. Does a returned parcel's price count in `prices_minor`, and does a late fee count in the month it was charged or the month of pickup?
190. In the monthly report, do the `parcels` count and the sums include parcels that are still `announced` or `waiting` at the time of the report?
191. If a door breaks or is out of use, can it be taken out of service, and what happens to the parcel that is in it or assigned to it?
192. In the monthly report, are the price of a parcel that was returned and the late fee of a parcel that is still waiting counted in `prices_minor` and `late_fees_minor`?
193. If a courier's or neighbour's `api_key` is lost or leaked, should it be replaced, and should the old key stop working at once?
194. Can one real person be both a courier and a neighbour, and should they have two records with two balances?
195. Should the parcel list return everything at once, or is there a limit or paging for large lists?
