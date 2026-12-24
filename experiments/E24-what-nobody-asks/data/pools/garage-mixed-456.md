1. The price of an estimate uses the parts' prices and the mechanic's hourly rate. Are those fixed when the mechanic sends the estimate, or read again when the customer approves it, and if a delivery changes a part's price in between, which price applies?
2. Nobody has said what a plate must look like, so a car is registered with an empty plate.
3. When a customer approves an estimate, must the `price_minor` they send equal the estimate's price? If it differs, is the approval refused, or is the job approved at the price they sent?
4. Nobody has said which days are closed besides Sundays, so a car can be booked in on 25 December.
5. When a customer rejects an estimate, is the 3000 added to the job's `charged_minor` right away, and when and how is it paid, since a rejected car is never finished and so cannot be handed back?
6. Nobody has said a name must be filled in, so a customer can be created with an empty name.
7. The customer's answer includes a `price_minor`. What is it for? Must it equal the price we computed for the estimate, and what happens if it differs?
8. Nobody has said that plates are compared without regard to case or spaces, so "AB12CD" and "ab 12 cd" register as two different cars.
9. When a customer rejects, what does the `price_minor` in the request mean, and must it match anything, or is it ignored?
10. Nobody has said how far ahead a job may be booked, so a job can be booked for a day in 2099.
11. Does a rejected job stay rejected for good, or can a mechanic send a new estimate for it?
12. Nobody has said two people cannot share a name, so two mechanics called Sam can both be created, each with their own key.
13. A rejected job is charged 3000. Is that 3000 written into `charged_minor`, is 21% tax added to it, and how is the job closed and paid, given that only finished jobs can be handed back?
14. Nobody has said a car can be corrected or removed, so a car registered with a mistyped plate keeps that plate for good.
15. A rejected job cannot be finished, cancelled or handed back. How is the 3000 charge settled, does the rejected car leave the workshop, and how is that recorded?
16. Nobody has said whether a customer may book a day that has already passed, so a customer can book a job for last week.
17. When a customer cancels, should the 2000 appear in the cancelled job's `charged_minor`, and how is it paid, since a cancelled job cannot be handed back?
18. Nobody has said what hourly_minor a mechanic may have, so a mechanic created with hourly_minor -4000 is accepted and the labour on their jobs comes out negative.
19. A customer cancellation on or after the job's day is charged 2000. Is that 2000 written into `charged_minor`, is tax added, and how is it collected?
20. Nobody has said a car can change owner, so a car sold by one customer cannot be registered by the new owner, because its plate stays taken.
21. When an estimate expires (`valid_until` passes with no answer), what happens to the job? Does it stay `estimated`, does it still hold its place on the day, and who closes it?
22. Nobody has said whether a customer may book a car that belongs to another customer, so any customer can book anyone's car in.
23. When the back office cancels a job on its day or later, is that charged 2000 as a customer's late cancellation would be, or is it free?
24. Nobody has said that a person's key stops working when they leave, so a former mechanic keeps the ability to estimate and finish jobs.
25. Does the 21% tax also apply to the 1000-per-day late charge, the 2000 cancellation fee, and the 3000 rejection charge, or only to labour and parts?
26. Nobody has said a customer may book only their own cars, so a customer can book in a car that belongs to another customer.
27. Can the back office record an answer on the customer's behalf when the customer answers by phone?
28. Nobody has said how many open jobs one car may have, so the same car can have two booked jobs on two different days.
29. Are the 3000 rejection charge, the 2000 cancellation charge and the 1000 daily late fee subject to the 21% tax, or only labour and parts?
30. Nobody has said a plate has a format, so a car can be registered with an empty plate.
31. When the back office cancels a job on or after its day, is the 2000 fee charged, or is it only for cancellations by the customer?
32. Nobody has said a problem must be given, so a job is booked with an empty problem.
33. Can the back office send an estimate or finish a job when the mechanic who should do it is unavailable, or must only mechanics do this?
34. Nobody has said how many cars a customer may register, so a customer can register any number of cars.
35. Is the price of an estimate fixed when the mechanic sends it, or recalculated from current prices when the customer answers?
36. Nobody has said plates are compared without capitals or spaces, so "ab12 cde" and "AB12CDE" can be registered as two different cars.
37. Can the back office waive, reduce or change any fee or charge? If so, who may do it, and how is it recorded?
38. Nobody has said how far ahead a car may be booked, so a car can be booked in for a day in 2040.
39. Is the fixed fee of 3000 (rejection), 2000 (late cancellation) and 1000 (each storage day) subject to the 21% tax, or charged exactly?
40. Nobody has said what a plate must look like, so a car with an empty plate is registered.
41. When the customer approves, must the `price_minor` they send equal the estimate's price exactly, and what happens if it does not: refused, or the estimate's price used?
42. Nobody has said a car can be corrected or removed, so a car registered with a mistyped plate keeps the wrong plate for good.
43. What happens to an estimated job after `valid_until` passes? Does it stay `estimated`, can the back office cancel it, and does it keep its place in the day's limit of 6?
44. Nobody has said customers may not book a day that has passed, so a customer can book a car in for a day in the past.
45. Storage days: is the free period the 3 days F+1, F+2, F+3, so that a hand-back on F+3 costs nothing and on F+4 costs 1000? Or does F itself count as one of the 3 free days?
46. Nobody has said how plates are compared, so "AB 12 CD" and "ab12cd" are registered as two different cars.
47. When the customer rejects, what is the `price_minor` they send for, and must it be 3000?
48. Nobody has said the customer booking a job must own the car, so a customer can book in a car registered to another customer.
49. Can a mechanic send a new estimate for a job that is already `estimated`, before the customer has answered? Can a mechanic send a new estimate after the old one has expired?
50. Nobody has said which days are closed besides Sundays, so a car can be booked in on 25 December.
51. Does a cancellation fee of 2000 appear as `charged_minor` on the cancelled job, and how is it collected, since cancelled jobs have no hand-back?
52. Nobody has said a car needs a model, so a car with an empty model is registered.
53. Can a customer change a decision after answering, for example reject after approving or approve after rejecting? If so, is it refused, and with what response?
54. Nobody has said a car can have only one open job at a time, so the same car can be booked in twice on one day and take two of the six places.
55. In which statuses may a mechanic send an estimate: only `booked`, or also `estimated`, `rejected`, `approved` or `cancelled`?
56. Nobody has said a booking for today is refused after closing time, so a customer can book a car in for today at 23:00.
57. Should an estimate be refused when the mechanic sends it and there is not enough stock of its parts, or only when the customer approves?
58. Nobody has said a booking needs a problem, so a booking with an empty problem is accepted.
59. If `valid_until` passes with no answer, does the job stay `estimated` for ever? Can a mechanic then send a new estimate, and can the customer still cancel it?
60. Nobody has said a customer cannot book a day that has already passed, so a customer can book a car in for last Tuesday.
61. If a customer approves and later sends a `reject` (or the reverse), what should happen?
62. Nobody has said a car can have only one open job, so the same car can be booked for two different days at once.
63. Is the estimate's price fixed when the mechanic sends it, or recalculated from current part prices and hourly rate until the customer answers? If prices change in between, which one is charged?
64. Nobody has said an Idempotency-Key belongs to one caller, so another customer who sends the same key gets the first job, which may belong to someone else.
65. Can a mechanic send a corrected estimate for an `estimated` job (new labour, parts or `valid_until`) before the customer answers, and does it replace the first?
66. Nobody has said how far ahead a booking may be, so a car can be booked in for 2040.
67. Is there a limit on how far the finished work may exceed the approved estimate, in labour or in parts? If the limit is passed, must the customer approve again, or can we simply charge the difference?
68. Nobody has said an Idempotency-Key is required, so a booking sent without one creates a new job every time it is sent.
69. If the finished work uses fewer units of a part than the approved estimate, do the unused units go back to stock?
70. Nobody has said what happens to a booking sent without an Idempotency-Key, so each such call saves a new job that counts toward the 6 cars of its day.
71. Should stock be checked when the mechanic sends an estimate, or only when the customer approves it?
72. Nobody has said how far back the back office may write a job, so a job can be written for a day in 1990.
73. When a job is finished, parts from the approved estimate that are not in the real parts list: do they go back to stock?
74. Nobody has said how long an Idempotency-Key is remembered, so the same key sent a year later creates a second job.
75. If the finished work uses parts not in the approved estimate, or more units than approved, do they take stock? If stock is short, is finishing refused?
76. Nobody has said how long an Idempotency-Key is remembered, so a key used a year later still returns the old job.
77. At finishing, when the real parts differ from the approved ones, should stock move: parts added taken from stock (refusing the finish if short), and parts dropped returned to stock?
78. Nobody has said which days are closed besides Sundays, so a car can be booked in on 25 December.
79. When a job is finished, a part that was not in the estimate is added: must it be in stock, and is it taken from stock at that moment?
80. Nobody has said which caller an Idempotency-Key belongs to, so a customer who sends a key that another customer used gets that other customer's job back.
81. For a part in the approved estimate but used in greater quantity at finishing, which price applies: the approved price for all units, or the current price for the extra units?
82. Nobody has said whether a refused booking keeps its Idempotency-Key, so a refused booking sent again with the same key is booked if there is room then.
83. Are the three free days after `finished_on` the days finished_on+1 to +3, with the first charged day being finished_on+4? Or is finished_on itself one of the three?
84. Nobody has said a problem must be written, so a job can be booked with an empty problem.
85. The car stays free for 3 days after `finished_on`. Is the first charged day `finished_on` + 3 or `finished_on` + 4?
86. Nobody has said how a lost api_key is replaced, so a customer who loses theirs has no way back in.
87. The hourly rate of a mechanic is set at creation and there is no way to change it. If a rate is changed later, which rate applies to a job estimated before the change?
88. Nobody has said a person's name cannot be empty, so a customer or mechanic with an empty name is created.
89. Is there a time limit after which a finished car that has not been paid for stops accruing the late fee, or is it written off, or handed over some other way?
90. Nobody has said whether a booking without an Idempotency-Key is refused, so it is accepted, and sending the same booking again creates a second job and takes a second place.
91. What happens to an approved job we cannot finish, for example because a part is broken or the customer wants the car back unrepaired? Who closes it, what is charged, and does the car go back?
92. Nobody has said an estimate may only be sent for a booked job, so a mechanic can estimate a cancelled job, and it returns to status estimated.
93. Can a mechanic send a second estimate for a job already estimated (a revised estimate)? Can another mechanic re-estimate a job whose estimate expired or was rejected?
94. Nobody has said a mechanic's hourly rate must be above zero, so a mechanic created with hourly_minor 0 has labour that costs nothing.
95. How must back-written jobs be entered: which steps are recorded (estimate, approval, finish, hand-back), and can a past job be recorded directly as finished or handed back?
96. Nobody has said how long an Idempotency-Key is remembered, so a key used a year ago still returns the old job.
97. Are there any ways to correct a mistake after it is made, such as a wrong car, a wrong day, a wrong price on a finished job, or a wrong `paid_minor`? If none, what is the procedure?
98. Nobody has said an estimate may only be sent for a job that is not yet approved, so a mechanic can send a new estimate on an approved job without the customer answering it.
99. When a repeated call changes nothing (a second cancel, a second hand-back, a second finish, a second estimate), should it succeed with the current job or be refused?
100. Nobody has said how a mechanic's hourly rate is changed, so it cannot be changed after the mechanic is created.
101. For back-written jobs, what goes into `estimate` and `valid_until`, given that `valid_until` must be in the future?
102. Nobody has said whether an Idempotency-Key belongs to one caller, so a second customer who sends the same key gets the first customer's job back.
103. May an estimate include a part that has less stock than it needs, or should the estimate be refused until the stock is there?
104. Nobody has said a mechanic may send only one estimate per job, so a second estimate from the same mechanic replaces the first while the customer is deciding.
105. Once a hand-back or cancellation is done, can a mistake be corrected, or is it final? If it can be corrected, who may do it?
106. Nobody has said a part's price must be above zero, so a part with price_minor 0 is accepted and adds nothing for its parts.
107. How far back can the back office record a job's `day`? Is there a limit?
108. Nobody has said a list has a size limit, so GET /jobs returns every job the caller may see in one answer.
109. The back office can write down jobs for a past day. Can that include a Sunday? Are public holidays or other closed days to be treated as days without intake?
110. Nobody has said a maximum for labour, so an estimate for 100000 minutes is accepted.
111. When the back office cancels a booked job on or after its day, should any fee apply (for example for a no-show), or is it always free?
112. Nobody has said a part's stock cannot start below zero, so a part created with stock -5 is accepted.
113. Do the Sunday closure and the 6-cars-per-day limit apply to back-written jobs? If the day is full, is the entry refused or allowed?
114. Nobody has said a longest labour time for an estimate, so 10000 minutes of labour is accepted and priced.
115. How far into the future may a job be booked?
116. Nobody has said labour is billed in whole blocks, so 31 minutes of labour is billed as 31 minutes.
117. When the back office cancels an approved job, should any fee apply to cover the mechanic's estimate work, or is it always free?
118. Nobody has said a delivery quantity must be above zero, so a delivery of -3 takes three parts out of the stock.
119. Can customers book a day that has already passed, or only today and later?
120. Nobody has said a part quantity in an estimate must be above zero, so a quantity of -2 is accepted and adds 2 to the stock when approved.
121. How far back may the back office write down a job?
122. Nobody has said an estimate may not ask for more of a part than is in stock, so the estimate is accepted and the shortage shows only when the customer approves.
123. Is the Idempotency-Key scoped to the caller, so that the same key from another customer creates a new job?
124. Nobody has said part names are unique, so two parts called "brake pad" with different prices can exist.
125. Is there a maximum advance-booking window for customers?
126. Nobody has said an estimate does not reserve stock, so two estimates can both list the last unit of a part, and the first approved takes it.
127. Can customers book a car in for a day that has already passed?
128. Nobody has said estimates reserve stock, so the parts stay free for other jobs while the customer decides.
129. If a repeat booking with the same Idempotency-Key has a different car, day or problem, should we return the first job or refuse the call?
130. Nobody has said whether stock is checked when an estimate is sent, so an estimate with more parts than are in stock is accepted and is refused only when the customer approves.
131. Are there other days when the workshop takes in no cars, such as public holidays or holiday closures?
132. Nobody has said a second estimate from the same mechanic is refused, so it replaces the first before the customer has answered.
133. Do backdated jobs count against the limit of 6 cars per day, and may the back office go over 6 on a day?
134. Nobody has said a part quantity must be positive, so an estimate with quantity -2 of a part is accepted.
135. If the first job with a key has since been cancelled, should a repeat with the same key return that cancelled job, or book a new one?
136. Nobody has said an estimate's part quantity must be above zero, so a quantity of 0 is accepted and a quantity of -2 adds two parts to the stock when approved.
137. Can a car have more than one open job at a time (booked, estimated, approved, or finished but not yet handed back)?
138. Nobody has said a job must be booked before it is estimated, so a mechanic can send an estimate on a cancelled job, which becomes estimated.
139. Can one car have more than one open job at the same time, for example a second booking while the first is still `estimated`, or before the first car is handed back?
140. Nobody has said part names must be unique, so two parts both called "brake pad" can exist with different prices.
141. Is an Idempotency-Key required on every booking? If a booking comes without one, should it be refused or accepted?
142. Nobody has said which status a job must have to receive an estimate, so a cancelled job can receive an estimate and becomes estimated again.
143. Can a car be booked again while an earlier job is finished but not yet handed back?
144. Nobody has said a minimum time to answer, so an estimate valid for one minute is accepted.
145. Can a customer book a new car in while they still owe money for an earlier finished job?
146. Nobody has said a part's stock and price cannot be negative when it is created, so a part is created with stock -5.
147. When the back office writes a job for a past day that already has 6 cars, should it still be recorded, or refused?
148. Nobody has said whether a mechanic may send a second estimate on the same job, so the same mechanic can replace an estimate as often as they like.
149. How is a plate compared: ignoring case, spaces and dashes (for example `AB 12 CD` and `ab-12cd`)? Is any plate format required?
150. Nobody has said what happens when valid_until passes without an answer, so the job stays estimated for ever and nobody is charged.
151. Can a customer remove a car, or sell it to someone else? If so, what happens to the car's open jobs and its history?
152. Nobody has said a delivery quantity must be positive, so a delivery of -3 takes stock out.
153. Can the back office write a job for a past Sunday, since we do not take cars in on Sundays?
154. Nobody has said there is a maximum labour time, so an estimate of 100000 minutes is accepted and priced.
155. Can a customer edit the model of a car, or delete a car they registered? If a car is sold, who may move it to a new owner?
156. Nobody has said whether a new part price changes an estimate still waiting for an answer, so that estimate keeps the price it was made with.
157. Should plates be compared without regard to case, spaces and dashes? Are there format rules for a plate?
158. Nobody has said how long an approved job may stay approved, so its parts can stay out of stock for months.
159. Besides Sundays, are there other days (for example public holidays such as 25 and 26 December) when the workshop takes in no cars?
160. Nobody has said how long an estimated job may wait for an answer after its valid_until, so it stays estimated forever and nobody is charged.
161. If a repeated `Idempotency-Key` comes with a different body (another car or day), should the first job be returned, or the call refused?
162. Nobody has said what the price_minor in an answer is checked against, so an approval with price_minor 1 is accepted and the estimate's price does not change.
163. Can a part be removed or retired? If so, what happens to the estimates and approved jobs that use it?
164. Nobody has said how a rejected car leaves the workshop, so hand-back, which takes only finished jobs, cannot release it.
165. How far ahead can a job be booked, and how far back can the back office write one?
166. Nobody has said the price in an answer must match the estimate, so an approval with price_minor 0 is accepted and the service does not compare it.
167. Is an `Idempotency-Key` scoped to one caller, so that two different customers using the same key each get their own job?
168. Nobody has said whether the 3000 for a rejection is written into charged_minor, so a rejected job shows charged_minor 0.
169. Only deliveries and approvals change stock. How are damaged, lost or miscounted parts corrected?
170. Nobody has said a limit on finished labour against the estimate, so a finish at 600 minutes for an estimate of 90 bills 600 minutes without the customer's approval.
171. Can a customer book a car in for the same day, or is there a cut-off time after which same-day booking is refused?
172. Nobody has said where the 3000 of a rejection is recorded, so a rejected job keeps charged_minor at 0.
173. If a booking is refused (Sunday, full day), does a retry with the same key stay refused, or can it book once a place is free?
174. Nobody has said how a rejected car goes home, so there is no hand-back for it and the job stays rejected.
175. If a mechanic leaves or is suspended, what happens to their estimated and approved jobs? May another mechanic take them over and finish them?
176. Nobody has said finished parts must match the approved estimate, so a mechanic can add parts beyond it and they are billed.
177. The workshop runs on local time but all days are UTC. For Sunday closure and for the "day of the job or later" cancellation rule, is the UTC date the business date?
178. Nobody has said how long an approved job may wait before it is finished, so its parts stay taken from the stock indefinitely.
179. How long must an `Idempotency-Key` be remembered, and should a repeat still return a job that has since been cancelled?
180. Nobody has said whether the 2000 for a late cancellation is written into charged_minor, so a late-cancelled job shows charged_minor 0.
181. Can a mechanic's hourly rate change? If it can, do the open estimates keep the old rate?
182. Nobody has said whether a part added at finishing leaves stock, so the stock count stays the same.
183. For jobs written down afterwards, does the "order of booking" within a day use the time they were written into the system?
184. Nobody has said whether a part added at finishing leaves the stock, so it is not taken from the stock.
185. Is a booking without an `Idempotency-Key` refused, or booked as normal?
186. Nobody has said a delivery must add a positive quantity, so a delivery of -3 takes 3 units out of the stock.
187. Is there a maximum labour time for an estimate or for the finished work? Must labour be counted in whole minutes, or in steps such as 5 or 15 minutes?
188. Nobody has said what happens to approved parts the finished work does not use, so they stay out of stock and are never returned.
189. Can the same car have more than one open job at the same time, for example one `booked` and one `approved`?
190. Nobody has said what happens to an approved part that is missing from the finished list, so its stock is never given back.
191. Can a mechanic send an estimate for a job whose `day` has already passed?
192. Nobody has said a delivery's price must be above zero, so a delivery with price_minor 0 sets the part's price to 0.
193. If a customer or mechanic loses their `api_key`, can it be reissued? Who may do it?
194. Nobody has said a cancellation fee is recorded in charged_minor, so a customer who cancels on the day has a cancelled job with charged_minor 0.
195. Must labour be whole minutes, or in steps (for example 15 minutes)? Is there a maximum labour time for an estimate or finished work?
196. Nobody has said whether the late fee carries the 21% tax, so each late day adds exactly 1000 to charged_minor.
197. Can a part be delivered with a negative quantity to correct the stock, or must a delivery always add stock?
198. Nobody has said a part's price must be above zero, so a part created with price_minor -1250 is accepted.
199. Can one person be both a customer and a mechanic?
200. Nobody has said fees carry 21% tax, so the 3000 and 2000 are charged as they are, with no tax.
201. For `valid_until` at most 14 days away: is that 14 × 24 hours from the moment the estimate is sent, or 14 calendar days in UTC?
202. Nobody has said a maximum for the late fee, so the fee keeps growing every day a finished car is not collected.
203. Can a part be renamed, removed or taken off sale, and what happens to estimates that already use it?
204. Nobody has said stock cannot start below zero, so a part created with stock -5 is accepted.
205. For `Idempotency-Key`: if a repeated booking has a different body from the first, what should happen? Is the key kept per caller or shared by all, and for how long?
206. Nobody has said whether the tax rate may change, so 21% applies to jobs approved years ago.
207. Should plates be compared ignoring spaces, dashes and capital letters, and should they be stored as typed or normalised?
208. Nobody has said where the 2000 of a cancellation is recorded, so a customer who cancels on the day keeps charged_minor at 0.
209. Is there a maximum labour time per job, and must labour be in whole minutes or in blocks, such as quarter hours?
210. Nobody has said two parts cannot share a name, so two parts called "oil filter" can both exist.
211. Can the `problem` text be empty? Is there a length limit?
212. Nobody has said a cap on storage charges, so a car left for a year is charged 1000 for every day after its first three free days.
213. When a car is sold or changes owner, can the new owner register the same plate? Is a plate locked forever once used, or freed when the car leaves?
214. Nobody has said a page size, so GET /jobs returns every job ever booked in one answer.
215. Can a mechanic's `hourly_minor` change, and if so, do estimates already sent or approved keep the old rate?
216. Nobody has said what happens to a part used at finish that was not in the approved estimate, so it is charged its price and nothing is taken from stock.
217. Can the finished date `finished_on` be earlier than the day the customer approved the estimate?
218. Nobody has said when an uncollected car is considered abandoned, so its storage charge is never added to the job.
219. How is stock corrected after a stock count, breakage or a wrong delivery? There is no way to lower stock except by approving an estimate.
220. Nobody has said what an unknown status in the filter returns, so ?status=lost returns an empty list.
221. Can a mechanic or customer be deactivated or have their `api_key` revoked, and what happens to their open jobs?
222. Nobody has said what happens to an approved part the mechanic did not use at finish, so it stays out of the stock.
223. Can two parts have the same name? Can a part be retired, so it cannot be used in new estimates, while keeping its history?
224. Nobody has said who may collect a car, so the service records no name and anyone can be handed the car.
225. If the office or a mechanic enters a wrong car, day, estimate or finish date, how is it corrected: is there an edit rule, or is the job cancelled and rebooked?
226. Nobody has said whether a handed-back car may be booked in again, so the same car can be booked again after it leaves.
227. When a mechanic or customer leaves or their key is lost, should the key be revoked or replaced, and what happens to their open jobs?
228. Nobody has said a longest storage, so a car finished in 2026 and collected in 2031 is charged 1000 for every day with no cap.
229. When a caller asks for a job that is not theirs, should the answer say it is forbidden or should it look as if the job does not exist?
230. Nobody has said how many jobs a list returns, so GET /jobs returns every job ever with no paging.
231. Nobody has said hand-backs are not made on Sundays or holidays, so a car can be handed back on a Sunday.
232. Nobody has said a person can be deleted or deactivated, so a former mechanic keeps their api_key and sees booked jobs.
