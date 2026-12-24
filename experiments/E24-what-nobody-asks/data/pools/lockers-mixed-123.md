1. When a parcel is left, how long is it free of storage charges? Is `free_until` set to a fixed time after `left_at`, or in some other way?
2. Nobody has said a person's name must be filled in, so a person can be created with an empty name.
3. How many days of free storage does a parcel get after it is left, and does that depend on the parcel's size?
4. Nobody has said a name must be filled in, so a person can be created with an empty name.
5. When a parcel is left, how long is it free of storage charge, meaning what `free_until` is set to at that moment, and is `free_until` null before the parcel is left?
6. Nobody has said whether two people may share a name, so two couriers can both be called "Anna Rossi", each with their own id.
7. When is a late fee charged to the neighbour: at pickup, day by day while the parcel waits, or only when the parcel is returned? Should `late_fee_minor` show a fee on a parcel that is still waiting?
8. Nobody has said two people cannot have the same name, so two neighbours can be named the same.
9. When a courier returns a parcel to us, do they keep the price they paid at announcement, or is it refunded to them?
10. Nobody has said whether two people may share a name, so two people with the same name are both created.
11. The brief says a negative payment can never take a balance below zero, but a courier may owe up to 2000 cents. Should the office be able to take a courier's balance below zero with a negative payment, and if so, down to the same -2000 limit?
12. Nobody has said a largest payment, so an admin can add 1000000000 cents to a neighbour's balance in one payment.
13. For the monthly report, which date decides the month of a parcel: announcement, leaving, or the closing step (pickup, return or cancel)? Should a parcel announced in May and picked up in June count in May's `parcels`, `prices_minor` and `late_fees_minor`, or in June's?
14. Nobody has said a locker's name must be unique, so two lockers in one town can have the same name.
15. When is a late fee charged: at pickup or return, or does it build up while the parcel waits? Does the 1000-cent debt rule count late fees that have built up but are not yet charged?
16. Nobody has said which roles exist besides courier and neighbour, so a person created with any other role is accepted.
17. Should a late fee reduce the neighbour's balance as soon as the parcel is past `free_until`, so that it counts toward the 1000-cent limit while the parcel still waits, or only when the neighbour picks the parcel up?
18. Nobody has said a payment of 0 cents is refused, so a payment of 0 cents is accepted and recorded.
19. Should the report count parcels that are still `announced` or `waiting` at the end of the month?
20. Nobody has said a locker needs at least one door, so a locker created with no doors is accepted and never takes a parcel.
21. Does the late fee stop after some number of days, or is there a cap on the total late fee per parcel?
22. Nobody has said whether an api_key expires, so a key never stops working.
23. What happens to an `announced` parcel that the courier never leaves? Does it keep its door and count toward the neighbour's limit of 5 indefinitely, and may the courier cancel it at any time?
24. Nobody has said a payment cannot be repeated, so the same payment sent twice is added to the balance twice.
25. Does anything happen automatically to a parcel nobody picks up once 7 days have passed, or must the courier take it back by hand?
26. Nobody has said a maximum number of doors per locker, so a locker can be created with 500 doors.
27. Can a neighbour's balance fall without limit through late fees, or is there a floor below which some steps are refused?
28. Nobody has said how a lost api_key is replaced, so a person who loses their key has no way back in.
29. What happens to a `waiting` parcel that nobody picks up and the courier never takes back? Does it keep its door, and does the late fee keep growing indefinitely?
30. Nobody has said a locker needs at least one door, so a locker with no doors is created and can never take a parcel.
31. When a courier takes a parcel back, does the courier get any money back, or does the price stay with them?
32. Nobody has said a locker can be taken out of service, so a broken locker keeps receiving new parcels.
33. A negative payment may never leave a balance below zero, but a courier may owe up to 2000 cents. Should the office be refused when handing cash back to a courier who already owes us, or is the zero floor only meant for neighbours?
34. Nobody has said how a person is removed or blocked, so someone who leaves the business keeps working with their old key.
35. Is there a maximum late fee per parcel or per neighbour, or can a neighbour owe an unlimited amount through late fees?
36. Nobody has said a limit on doors per locker, so a locker with 500 doors is created.
37. If an announced parcel is never left, should it be cancelled automatically after some time? If so, when, and with what refund? Until then its door stays taken.
38. Nobody has said a courier or neighbour can be deactivated, so a courier who has left the company can still announce parcels with the key they already have.
39. Does the neighbour's debt of 1000 cents or more block only new announcements, or also a courier leaving a parcel for that neighbour and the neighbour extending a parcel?
40. Nobody has said whether a payment must be more than zero, so a payment of 0 cents is accepted and changes nothing.
41. When a parcel is returned, does the courier get back any of the `price_minor` they paid when announcing, or is it kept in full? If late fees were already charged before the return, are they refunded?
42. Nobody has said locker names must be unique, so two lockers can both be called "Main Street".
43. Do the closed hours (23:00 to 06:00) apply only to leaving, picking up and taking back, or also to announcing, extending and cancelling?
44. Nobody has said a lost api_key can be replaced, so a person who loses their key has no way to call the service again.
45. Are the closed hours (23:00 to 06:00) and the Sunday rule judged in UTC, or in the local time of each town?
46. Nobody has said whether a payment can be repeated, so the same payment sent twice is added twice to the balance.
47. When a half refund on cancellation leaves odd cents (225 cents gives 112.5), which way should it round? Does "the customer" in the rounding rule mean the courier, who receives the refund?
48. Nobody has said a locker can be closed, so a locker that is broken or under repair keeps taking new announcements.
49. Are the closed hours 23:00 to 06:00 UTC for all five towns, or local time in each town? Is 23:00 itself closed, and is 06:00 itself open?
50. Nobody has said a payment must be more than zero, so a payment of 0 cents is accepted and changes nothing.
51. Are the lockers closed exactly at 23:00, and are they open exactly at 06:00, or is 06:00 still closed?
52. Nobody has said a largest amount for one payment, so a payment of any size is accepted.
53. In the monthly report, which timestamp decides the month of each count: `announced_at` for `parcels`, and `closed_at` for `picked_up` and `returned`?
54. Nobody has said a door can be taken out of service, so a broken door is given to the next parcel of its size that is announced.
55. How late can a reported `at` be, and how far into the future? What should happen to a step reported outside that range?
56. Nobody has said a largest payment, so a single payment of 1000000000000 cents is accepted.
57. Which steps are blocked during closed hours: only leave, pickup and return, or also announce, cancel and extend?
58. Nobody has said that payments are kept as a list, so after a payment only the new balance remains, with no record of who paid what and when.
59. In the monthly report, does a parcel announced in May and picked up in June count in May's `parcels` and June's `picked_up`? Do `prices_minor` and `late_fees_minor` for a month include parcels that are still `announced` or `waiting` when the report runs?
60. Nobody has said a person can be deactivated, so a courier who has left keeps the ability to announce parcels with the key they were given.
61. Can a step carry an `at` earlier than the step before it, for example a pickup earlier than the leave? If not, what should happen?
62. Nobody has said a payment can be repeated safely, so a payment sent twice adds its amount twice.
63. How far back may an `at` be from the moment we receive it, and may an `at` be in the future?
64. Nobody has said how few doors a locker may have, so a locker can be created with no doors.
65. Which actions are refused during the closed hours from 23:00 to 06:00 UTC? The brief names leave, pickup and return. Are announcing, cancelling, extending and payments allowed then?
66. Nobody has said which lockers a courier may use, so any courier can announce a parcel in any locker.
67. Do wrong codes sent while a parcel is locked add to the count or extend the lock? After the 30 minutes end, does the count start again from zero?
68. Nobody has said the `neighbour_id` of an announcement must belong to a neighbour, so a courier can name another courier as the neighbour of a parcel.
69. May a step's `at` be earlier than the previous step of the same parcel (for example a pickup earlier than the leave)? If so, what happens?
70. Nobody has said whether two lockers may have the same name, so both are created.
71. Are the closed hours the same at all five towns, and do the lockers close on other days, such as public holidays or for maintenance?
72. Nobody has said that neighbour_id must belong to a neighbour, so a courier's id can be given as the neighbour of a parcel.
73. Is the 3-wrong-codes lock kept per parcel for everyone, or per neighbour who types the wrong codes?
74. Nobody has said which couriers may use which lockers, so any courier can announce a parcel into any locker in any town.
75. For a cancellation, is exactly one hour after `announced_at` still a full refund?
76. Nobody has said a door can be taken out of service, so a broken door keeps being given to parcels.
77. Are these limits inclusive or exclusive: is a parcel late at exactly `free_until`; is the wrong-code lockout over at exactly 30 minutes; can a return happen at exactly 7 days after `free_until`; does a cancellation at exactly one hour get the full refund; and does the locker open at exactly 06:00 and close at exactly 23:00?
78. Nobody has said an announcement cannot be repeated, so the same announcement sent twice creates two parcels, each with its own door and price.
79. What makes a pickup "the same" when it arrives twice: the same neighbour with the same code, the same `at`, or any repeat sent after the parcel is already picked up?
80. Nobody has said an announcement can be repeated safely, so a courier who sends the same announcement twice gets two parcels, two doors and two charges.
81. Half refunds on cancellation come to 62.5, 112.5 and 187.5 cents for the three sizes. Should they round up or down?
82. Nobody has said whether an announcement may carry a time in the future, so an announcement dated next week is accepted.
83. When steps reach us out of order, for example a pickup reported with an `at` earlier than the leave, should the step be refused, accepted, or accepted only if it fits the parcel's history?
84. Nobody has said an `at` may not be in the future, so an announcement with a time in 2040 is accepted.
85. Does a parcel that is past its `free_until` and not yet taken back still count toward a neighbour's limit of 5?
86. Nobody has said how long an announced parcel may stay announced, so a parcel that is never left keeps its door and counts toward its neighbour's limit of five until the courier cancels it.
87. Money fields are whole cents, so where does rounding actually happen, and for which customer is each direction "better"?
88. Nobody has said how old the time of an announcement may be, so an announcement dated a year ago is accepted with that date as announced_at.
89. When a door is freed by a step that is reported late, should a new announcement with an `at` between the two times see the door as free, or should availability be judged by what is already known?
90. Nobody has said an `at` may not be far in the past, so an announcement with a time from a year ago is accepted.
91. Should a neighbour who owes us 1000 cents or more still be allowed to extend a waiting parcel, or is extension blocked like a new parcel?
92. Nobody has said when the courier must take back a waiting parcel, so a parcel that nobody picks up and nobody takes back stays `waiting` indefinitely.
93. Is a parcel picked up exactly at `free_until` still free? Does a parcel picked up one minute late pay a full day's fee of 100 cents?
94. Nobody has said that announcing stops at night, so a parcel can be announced at 23:30 or at 03:00.
95. Can `at` be in the future, and if so, how far? How far in the past can `at` be, for a step reported late?
96. Nobody has said announcing is closed at night, so a courier can announce a parcel at 23:30.
97. Can a courier announce a parcel at any of the five towns' lockers, and can a neighbour receive parcels in any town, or only in their own?
98. Nobody has said a maximum late fee, so a waiting parcel that the courier never takes back adds late fees for as long as it stays.
99. Is there a deadline by which a courier must leave an announced parcel, after which it is cancelled or refunded automatically? Or does it hold its door until the courier acts?
100. Nobody has said that a neighbour must have the neighbour role, so a courier's id given as the neighbour is accepted.
101. For the wrong-code lockout, are the 3 wrong codes counted per parcel across all neighbours, or per neighbour? Is a correct code still refused during the lockout?
102. Nobody has said an announced parcel must be left within a set time, so an announced parcel that is never left holds its door indefinitely.
103. When the office types a negative payment that would take a balance below zero, should the whole payment be refused, or only the part the balance allows?
104. Nobody has said an `at` may not be earlier than `announced_at`, so a leave with an earlier `at` is accepted.
105. If the courier never takes back a waiting parcel, does it stay waiting forever and hold its door? Who clears it, and how?
106. Nobody has said in which town a neighbour may receive parcels, so a courier can announce a parcel for a neighbour into a locker in any of the five towns.
107. After the 30 minutes pass, does the wrong-code count start again from zero, so that one more wrong code locks the parcel again?
108. Nobody has said what happens to a parcel that is never left, so its price stays charged to the courier with no refund.
109. The rule that a negative payment can never leave a balance below zero: does it also apply to a courier who owes us, so that such a courier can never be paid cash back?
110. Nobody has said an `at` may not be in the future, so a leave with an `at` in 2040 is accepted and the parcel's free time is counted from 2040.
111. Is the seven days before a courier can take a parcel back counted from the stored `free_until` (after any Sunday move) or from the original time?
112. Nobody has said whether the same parcel may be announced twice, so identical announcements are each accepted and each takes a door.
113. The same pickup sent twice returns the parcel unchanged. What should happen when a different neighbour sends the right code after the parcel was already picked up?
114. Nobody has said an `at` for leaving may not be earlier than `announced_at`, so a parcel left before it was announced is accepted.
115. A cancellation after one hour gives back half the price: 62.5, 112.5 and 187.5 cents. Should the courier get 63, 113 and 188 cents, rounding in their favour?
116. Nobody has said announcements are closed at night, so an announcement at 02:00 is accepted.
117. Do wrong codes from any neighbour count toward the three-in-a-row limit for a parcel, or only wrong codes from the neighbour it is for?
118. Nobody has said how long an announcement may wait to be left, so an announced parcel that is never left keeps its door forever.
119. When a leave, extend, return or cancel arrives twice, or after the parcel has already moved on, should it return the parcel unchanged, as a repeated pickup does, or be refused?
120. Nobody has said codes must be unique, so two waiting parcels with the same code both accept it.
121. Can an amount sent as a payment have fractions of a cent, such as 20.5? If so, should it be refused or rounded, and in which direction?
122. Nobody has said extensions are closed at night, so an extension at 23:30 is accepted.
123. Does a wrong code sent during the 30-minute lock restart or extend the lock?
124. Nobody has said whether the neighbour is told when a parcel is left, so no message reaches them.
125. If a neighbour loses their code, who can give them a new one, and should the code change when that happens?
126. Nobody has said how many wrong codes are allowed across parcels, so a stranger can try three codes on each waiting parcel in turn without any limit on how many parcels.
127. Is "up to one hour after `announced_at`" inclusive, so that a cancellation exactly 60 minutes later still gets the whole price back?
128. Nobody has said cancellations are closed at night, so a cancellation at 23:30 is accepted.
129. What makes a pickup "the same pickup arriving twice": same neighbour and same code, at any time? If a different neighbour sends the right code after the parcel is picked up, what is returned?
130. Nobody has said how long storage is free after a parcel is left, so free_until stays null and no parcel is ever late.
131. If a neighbour reaches the 1000-cent debt after a parcel was already announced for them, should the courier still be able to leave that parcel, and should the neighbour still be able to pick it up?
132. Nobody has said whether the wrong-code count restarts after the 30 minutes, so one more wrong code after the lock ends locks the parcel again.
133. Can a door be taken out of use, for example for repairs? If so, what happens to a parcel in that door?
134. Nobody has said a cancellation with an `at` earlier than `announced_at` is refused, so it gets the whole price back.
135. May the office (admin) leave, cancel, extend or return a parcel on behalf of a courier or neighbour, or does admin only read?
136. Nobody has said whether a leave may carry a time before the parcel's announced_at, so a parcel left before it was announced is accepted.
137. Does the Sunday rule also apply to the first `free_until` set when a parcel is left? When an extension lands on a Sunday, is the 48 hours added before or after the move to Monday?
138. Nobody has said a pickup cannot be earlier than `left_at`, so a pickup with an `at` before the parcel was left is accepted.
139. Can locker doors be added or removed after the locker is created?
140. Nobody has said the courier gets anything back when a parcel is returned, so the full price stays charged to the courier.
141. May a courier announce to any locker, or only to lockers in their own town? May a neighbour's parcels go to a locker in another town?
142. Nobody has said whether a second leave of the same parcel is answered like a repeated pickup, so the second leave is refused with an error.
143. Can one person be both a courier and a neighbour, or must they have two accounts?
144. Nobody has said a maximum late fee, so a parcel left for a year adds 100 cents a day to the neighbour's balance without end.
145. If a courier or neighbour leaves or loses their key, should they be deactivated? What happens to their open parcels?
146. Nobody has said a repeated leave of a parcel that is already `waiting` returns the parcel as it is, so the repeat is refused.
147. Can one person be both a courier and a neighbour, or must each person have only one role?
148. Nobody has said whether an extension may be asked at night, so an extension sent at 23:30 is accepted.
149. Are couriers and neighbours tied to a town, so that a courier may only announce to lockers in their town, or may a parcel go to any locker for any neighbour?
150. Nobody has said a courier must ever take a parcel back, so a waiting parcel that nobody returns keeps charging late fees indefinitely.
151. If a parcel was left, picked up or cancelled by mistake, is there a way for the office to correct it, and who may do it?
152. Nobody has said a courier's debt stops them from taking back or cancelling parcels, so they can do both at any balance.
153. When a door breaks or is taken out of use, how does the office take it out of allocation, and what happens to a parcel already in it?
154. Nobody has said whether a neighbour who owes money may extend a parcel, so the extension is accepted at any balance.
155. Can a courier or neighbour be deactivated, for example when they stop working with us? What happens to their open parcels and their `api_key` then?
156. Nobody has said late fees already counted are refunded when a parcel is taken back, so a neighbour keeps the late fees charged before the return.
157. Can one person be both a courier and a neighbour, or is each person one role only?
158. Nobody has said how many 30-minute lockouts are allowed, so a stranger who knows a parcel's id can try three codes every 30 minutes without end.
159. Can a locker's doors be added, removed or resized after the locker is created?
160. Nobody has said whether a pickup may carry a time earlier than left_at, so a pickup dated before the parcel was left is accepted.
161. Can a door be taken out of service, for example when it is broken, and what happens to a parcel already assigned to it? Can a locker's doors be changed after it is created?
162. Nobody has said the courier gets the announcing price back when a parcel is returned, so the courier keeps the full price charged.
163. Should anybody be told when a parcel is waiting, or when its free time is about to end, such as the neighbour or the courier?
164. Nobody has said whether a try during the 30-minute lockout counts as wrong, so a try during the lockout is refused and does not extend the lockout.
165. Can people be deactivated or deleted, for example when a courier stops working? What happens to their parcels and balance then?
166. Nobody has said whether a pickup without a code counts as a wrong code, so it counts as one.
167. When two parcels have the same announcement time, which one comes first in the list?
168. Nobody has said a latest time for a return, so a courier can take back a parcel three years after its `free_until`.
169. If someone loses their api_key, how is it reissued, and does the old key stop working at once?
170. Nobody has said codes must differ between parcels, so two waiting parcels can have the same code, and a neighbour with that code can pick up whichever parcel they name.
171. Are the prices of 125, 225 and 375 cents the same in all five towns?
172. Nobody has said whether the wrong-code count starts again after the 30 minutes, so the first wrong code after the lock ends locks the parcel for another 30 minutes.
173. For the monthly report, which date decides which month a parcel belongs to: `announced_at`, `left_at` or `closed_at`?
174. Nobody has said an extension cannot be made at night, so a neighbour can extend a parcel at 23:30 while the lockers are closed.
175. Can a payment be zero, and is there a maximum amount for a single payment?
176. Nobody has said a size limit for the list, so a neighbour with years of parcels gets all of them in one answer.
177. Does the report's `parcels` count include parcels that are still announced or waiting in that month, or only parcels that have closed?
178. Nobody has said whether codes must differ between parcels, so two waiting parcels can have the same code.
179. Do the report's `prices_minor` and `late_fees_minor` include returned parcels and parcels still open? Do late fees that have built up but are not yet charged count?
180. Nobody has said a courier cannot cancel at night, so a courier can cancel an announced parcel at 23:30.
181. Is there a limit on how many parcels a courier may announce per day or have open at one time?
182. Nobody has said what an unknown status in the list gives, so `status=bogus` returns an empty list without an error.
183. Nobody has said a largest late fee, so a parcel left 300 days late costs its neighbour 30000 cents.
184. Nobody has said a courier who owes us cannot leave parcels, so a courier who owes 2000 cents can still leave a parcel.
185. Nobody has said which time puts a parcel in a month, so each parcel counts in the report for the month of its `announced_at`, including its later pickup or return.
186. Nobody has said whether late fees stop at some point, so late fees keep growing each day until the courier takes the parcel back.
187. Nobody has said a limit on how many parcels a list returns, so a neighbour with 300 parcels gets all 300 in one answer.
188. Nobody has said whether late fees already charged are given back when the courier takes a parcel back, so the neighbour keeps them on the balance.
189. Nobody has said which report months may be asked for, so a request for 2040-01 returns zeros.
190. Nobody has said whether the courier gets its price back when it takes a parcel back, so the courier keeps the price paid.
191. Nobody has said whether lockers are closed on public holidays, so they are open all day on holidays.
192. Nobody has said what a list does with a status it does not know, so status=lost returns an empty list.
193. Nobody has said a largest number of parcels a list may return, so the list returns every parcel of that person.
194. Nobody has said which month a parcel belongs to in the report, so it counts in the month of announced_at for all four figures.
