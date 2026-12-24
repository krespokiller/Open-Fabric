1. When a customer rejects an estimate and the 3000 charge applies, is 3000 put into the job's charged_minor straight away, and does the 21% tax apply to it?
2. Nobody has said a car must belong to the customer who books it, so the service books in a car registered to another customer.
3. When a customer approves, must their price_minor equal the estimate's price_minor exactly? If not, should the call be refused, or does it count as agreement to the price they sent?
4. Nobody has said what an hourly rate may be, so a mechanic created with `hourly_minor` 0 is stored with 0, and their labour costs nothing.
5. When a customer answers an estimate, must the `price_minor` they send equal the estimate's price? If it differs, is the call refused, or is the sent price taken as the agreed price?
6. Nobody has said a plate format, so a car can be registered with the plate "x".
7. When a customer cancels a booked job on or after its day and is charged 2000, is that 2000 kept as the cancelled job's charged_minor, and does the 21% tax apply to it?
8. Nobody has said plates are compared without spaces or case, so "AB 12 CD" and "ab12cd" are two cars, and both can be registered.
9. On a rejection, what does price_minor mean? Must it be 3000, or is it ignored?
10. Nobody has said a name must be filled in, so a person created with an empty `name` is accepted.
11. Is the estimate's price fixed when the mechanic sends it, or is it worked out again when the customer answers, if part prices change in between (for example, a delivery sets a new price)?
12. Nobody has said that plates are compared without spaces or capitals, so "ab 12 cd" and "AB12CD" count as two plates and the same car can be registered twice.
13. Is there any charge when a booked car never comes in (no-show), or is it free to cancel?
14. Nobody has said what a plate looks like, so the service accepts a plate of any text, including an empty one.
15. After a rejection, how does the customer pay the 3000 and collect the car, given that hand-back is only for finished jobs?
16. Nobody has said a mechanic must be given an hourly rate, so a mechanic created without `hourly_minor` is accepted, and nobody has said what their labour costs.
17. When the work is finished, are the parts of the approved estimate priced at the prices they had when the estimate was sent, or at the prices they had when the customer approved it?
18. Nobody has said a limit on cars per customer, so one customer can register any number of cars.
19. For a rejected job, how is the 3000 collected and how does the car leave, given that hand-back only applies to finished jobs?
20. Nobody has said a car must have a model, so the service registers a car with an empty model.
21. Is the 3000 rejection charge stored as the job's charged_minor, and is the job closed once it is rejected?
22. Nobody has said an `api_key` expires or is taken away when a mechanic leaves, so a mechanic who has left can still estimate and finish jobs with their key.
23. Does a rejected job's `charged_minor` show 3000 straight away, or only later?
24. Nobody has said a customer may book in only cars of their own, so a customer can book in a car registered to another customer.
25. For the 3 free days after finished_on, if the car is finished on day D, is D+3 free and is the first charged day D+4?
26. Nobody has said how many cars a customer may register, so the service accepts any number from one customer.
27. When valid_until passes with no answer, does the job stay estimated, become expired (a new status), or get cancelled automatically? Is any charge due?
28. Nobody has said how many cars a customer may register, so one customer can register any number of cars.
29. Are the 3000 rejection charge, the 2000 cancellation charge and the 1000 late-return charge taxed at 21% like labour and parts, or are they taken as flat amounts?
30. Nobody has said a name is required, so a customer can be created with an empty name.
31. Does the 1000-per-day late fee carry the 21% tax, and is it added to charged_minor at hand-back so that paid_minor must equal the total including the fee?
32. Nobody has said a name must be filled in, so the service creates a person with an empty name.
33. After valid_until, should a customer who repeats an earlier approve or reject get the job back unchanged, or be refused as too late?
34. Nobody has said how a plate is written, so "AB 12 CD" and "AB12CD" are two different plates, and both can be registered.
35. Is the 2000 cancellation charge stored in `charged_minor` of the cancelled job, so that it is what the customer owes?
36. Nobody has said a minimum hourly rate, so a mechanic created with `hourly_minor` 0 works for nothing.
37. Does the back office ever correct a charged_minor after finish or hand-back, for example after a mistake or a disputed amount?
38. Nobody has said a mechanic's hourly rate must be above zero, so the service creates a mechanic with `hourly_minor` 0 or below, and prices their labour at zero or less.
39. Can a customer change their decision after answering (reject after approve, or approve after reject), or is the first answer final?
40. Nobody has said a part's name must be unique, so two parts both called "brake pad" can exist with different ids and prices.
41. For a car finished on 10 January, which hand-back days are charged? Is a hand-back on 13 January free, on 14 January 1000, and on 16 January 3000?
42. Nobody has said a mechanic must have an hourly rate, so a mechanic created without `hourly_minor` is accepted and the labour of their estimates has no rate.
43. When the customer approves, should price_minor equal the estimate's price exactly, and what should happen if it does not?
44. Nobody has said how many open jobs a mechanic may hold, so the service lets one mechanic be given every booked job.
45. Can the back office record an answer on a customer's behalf, for customers who answer by phone?
46. Nobody has said a part's price must be above zero, so a part created with `price_minor` 0 is priced at nothing in every estimate and finished job.
47. What status does an `estimated` job get when its `valid_until` passes without an answer, and who may cancel it then?
48. Nobody has said how a person stops working, so a mechanic who has left keeps an api_key that works forever.
49. When the customer rejects, what should price_minor be, and is it checked against anything?
50. Nobody has said a part's price must be above zero, so the service creates a part with `price_minor` 0 or below and sells it at that price.
51. Should sending an estimate check stock now, or only the customer's approval?
52. Nobody has said a part cannot start with negative stock, so a part created with `stock` -3 is stored with -3.
53. Can a mechanic send a new estimate for a job that is already `estimated` and not yet answered, replacing the first one? Can they do it after the first has lapsed?
54. Nobody has said how a lost api_key is replaced, so a customer who loses theirs has no way back in.
55. If a part's price changes between the estimate and the customer's answer, does the answer use the price quoted in the estimate or the new price?
56. Nobody has said stock must be zero or more when a part is created, so the service creates a part with negative stock.
57. If stock of an estimated part is short when the customer approves, should the job stay estimated so the mechanic can send a new estimate?
58. Nobody has said a delivery's quantity must be above zero, so if the stock is 2, a delivery with `quantity` -3 leaves it at -1.
59. Can a mechanic estimate a job again after the customer has rejected it?
60. Nobody has said a part name must be unique, so two parts with the same name and different prices can be created.
61. How is labour charged for minutes that are not whole hours: exactly pro rata to the minute, or rounded up to a block such as 15 minutes?
62. Nobody has said a delivery must add stock, so a delivery with a negative quantity takes stock away, even below zero.
63. Can the same mechanic send a second estimate on a job before the customer answers, replacing the first?
64. Nobody has said a delivery's `price_minor` cannot be negative, so a delivery with `price_minor` -1400 sets the part's price to -1400.
65. After `valid_until` has passed, does a repeated answer with the same decision still return the job unchanged, or is it refused?
66. Nobody has said a delivery quantity must be above zero, so a delivery of quantity 0 is accepted and sets the new price.
67. When the work is finished, which hourly rate applies: the mechanic's rate when the estimate was sent, or their rate on the finish day?
68. Nobody has said which days the workshop is closed apart from Sundays, so the service books in a car on 25 December.
69. After a rejection or a refused approval, can any mechanic estimate the same job again?
70. Nobody has said how far ahead a job can be booked, so a car can be booked in for a day in 2040.
71. If the customer repeats an answer with the same decision but a different `price_minor`, what happens?
72. Nobody has said a delivery quantity cannot be negative, so a delivery of -3 takes three units out of the stock when the stock covers it.
73. If the real work on a finished job costs more than the approved estimate, may the price be charged without the customer approving the higher amount again?
74. Nobody has said a cut-off time on the day, so the service books in a car for today after the workshop has closed.
75. Must the car's day have arrived before a mechanic can estimate? Can an estimate be sent for a job whose day is already past?
76. Nobody has said which days other than Sundays are closed, so a car can be booked in for 25 December 2026.
77. Can the back office record an answer on behalf of a customer who phones in, since the answer endpoint lists only the customer?
78. Nobody has said an estimate's price is fixed when it is sent, so a delivery that changes a part's price changes the price of an estimate not yet answered.
79. On finishing, do parts from the approved estimate that were not used go back to stock?
80. Nobody has said how far ahead bookings are taken, so the service books in a car for any day, years ahead.
81. When are an estimate's part prices fixed: when the mechanic sends it, or when the customer approves? Deliveries can change prices in between.
82. Nobody has said a customer cannot book a day that has already passed, so a customer can book a car in for yesterday, and the booking takes one of that day's six places.
83. Can the back office register a car for a customer who phones in, since the car endpoint lists only customers?
84. Nobody has said a quantity in an estimate must be at least 1, so an estimate with 0 of a part is accepted.
85. On finishing, if more of a part is used than approved, or a part not in the estimate is used, and stock is too low, is the finish refused?
86. Nobody has said a booking needs a problem, so the service books in a car with an empty `problem`.
87. Is a mechanic's hourly rate fixed for good? If it can change, do existing estimates keep the old rate?
88. Nobody has said a customer may book only their own cars, so a customer can book a job for another customer's car, and then only that car's owner sees the job.
89. Can the back office record an estimate or a finish on behalf of a mechanic, for example from a phone call?
90. Nobody has said an estimate may not ask for more of a part than is in stock, so an estimate for 50 units of a part with 8 in stock is accepted, and the shortage shows only on approval.
91. Can a mechanic send a new estimate for a job they have already estimated, to correct a mistake?
92. Nobody has said what happens when a booking has no Idempotency-Key, so the service does not check it for repeats, and a repeated call books a second job.
93. Is labour billed to the exact minute, or rounded up to a block such as 15 minutes?
94. Nobody has said a car may have only one open job, so a car can have two `booked` jobs on different days.
95. How far ahead may a customer book a car in? Can a customer ever book a day that has already passed?
96. Nobody has said a longest labour time, so an estimate of 100000 minutes is accepted.
97. After a rejection, or after valid_until has passed with no answer, can a mechanic send a new estimate for the same job?
98. Nobody has said an Idempotency-Key belongs to one caller, so a customer who sends a key another customer already used gets that other customer's job back.
99. Does "14 days away" mean 14 x 24 hours from the moment of the call, or up to the same time 14 calendar days later? Is exactly 14 days allowed?
100. Nobody has said a problem must be written, so a job can be booked with an empty `problem`.
101. Does the Sunday rule apply to jobs the back office writes down after the fact?
102. Nobody has said an estimate can be sent only for a booked job, so a mechanic can send an estimate for a cancelled job, which becomes `estimated`.
103. If valid_until passes with no answer, does the job stay `estimated` indefinitely, and who may then cancel it?
104. Nobody has said one car may hold only one job that is not cancelled, so the service books the same car twice on the same day, using two places.
105. If a car is finished on day D, is a hand-back on D+3 free, with the first 1000 charged on D+4?
106. Nobody has said the `Idempotency-Key` header is required, so a booking sent without it creates a new job each time it is sent.
107. Must finish and hand-back also avoid Sundays, or is the Sunday rule only for the day a car comes in?
108. Nobody has said a mechanic may not send a second estimate, so the same mechanic's second estimate replaces the first, even one the customer has already approved.
109. If the customer sends the same decision again after valid_until has passed, should they get the job back unchanged, or be refused?
110. Nobody has said stock is checked when an estimate is sent, so the service accepts an estimate for 50 of a part that has 2 in stock.
111. Does the 1000 late fee count each day from D+4 through the hand-back day inclusive, with no cap?
112. Nobody has said an `Idempotency-Key` belongs to one caller, so a second customer who sends the same key gets the first customer's job back.
113. Can the day of a `booked` job be moved, or must the customer cancel and book again?
114. Nobody has said the price in an answer must equal the estimate's price, so a customer can approve an estimate of 50000 cents with a price of 1 and the job is approved.
115. Is stock checked when the estimate is sent, or only when the customer approves?
116. Nobody has said a part quantity must be above zero, so the service accepts an estimate with a negative quantity, and approving it adds that many to the stock.
117. Are the 1000 late fee, the 2000 cancellation fee and the 3000 rejection charge subject to the 21% tax, or are they exact amounts?
118. Nobody has said how long an `Idempotency-Key` is remembered, so a key used a year ago still returns its old job.
119. Is an `Idempotency-Key` kept per caller, or is it shared across all callers?
120. Nobody has said an answer must come before the day of the job, so an estimate for a car whose day was three weeks ago can be approved, and its parts leave the stock.
121. Can the back office record an answer to an estimate for a customer who answers by phone?
122. Nobody has said a maximum for labour, so the service accepts an estimate of 100000 minutes of labour.
123. At finish, if a part from the approved estimate is left off the finished list, does its stock go back to the shelf?
124. Nobody has said how many jobs a list may return, so `GET /jobs` returns every job in one answer, however many there are.
125. If a repeated booking key comes with a different car or day, does the caller get the first job back, or a refusal?
126. Nobody has said whether the 3000 for a rejection carries the 21% tax, so a rejection is charged 3000 with no tax added.
127. Can a job be handed over to a different mechanic, for example when the first is off sick, and what happens to the estimate then?
128. Nobody has said which job statuses accept an estimate, so the service accepts an estimate for an approved job, which goes back to `estimated` and keeps the stock already taken for its parts.
129. At finish, if the finished list adds a part not in the estimate, or more of an approved part, should the extra come from stock? Is the finish refused if stock is short?
130. Nobody has said what an unknown value in `?status=` does, so `?status=gone` returns an empty list.
131. If the first booking with a key was refused (for example, the day was full), does a repeat with the same key get that refusal, or may the caller try again?
132. Nobody has said the 3000 for a rejection is recorded on the job, so a rejected job keeps `charged_minor` at 0.
133. If a mechanic's hourly rate changes, does the new rate apply to estimates already sent?
134. Nobody has said a mechanic may send only one estimate per job, so a second estimate from the same mechanic replaces the first, and the first is lost.
135. For an approved part whose quantity rises at finish, is the whole line priced at the approved price, or only the approved units at that price with the extra at the current price?
136. Nobody has said a mechanic may estimate only a `booked` job, so a mechanic can send an estimate for a `cancelled` job, and the job becomes `estimated` again.
137. Is the stock checked when the mechanic sends the estimate, or only when the customer approves it?
138. Nobody has said the 2000 for a cancellation on the day is recorded on the job, so a cancelled job keeps `charged_minor` at 0.
139. Can a car have more than one open job at the same time, for example a booked job and an approved job?
140. Nobody has said the answer's price must match the estimate's price, so the service stores whatever `price_minor` the customer sends as the estimate's price.
141. Can a customer book a car for a day that has already passed?
142. Nobody has said a mechanic may not send a second estimate, so the same mechanic can send another estimate for an `estimated` job, and it replaces the first one.
143. When a job is finished, are parts from the approved estimate that were not used given back to stock?
144. Nobody has said how a rejected car leaves, and hand-back takes only finished jobs, so a rejected car can never be handed back.
145. Can a customer move a booked job to another day, or must they cancel and book again?
146. Nobody has said a customer may not change an approval, so the service turns an approved job into `rejected` when the customer sends reject before `valid_until`, and returns its parts to stock.
147. Can the back office book a backdated job on a Sunday?
148. Nobody has said a maximum labour time, so an estimate with `labour_minutes` 1000000 is accepted.
149. At finishing, if a part of the estimate is used in a larger quantity than was estimated, is the extra quantity priced at the estimate's price or at the current price, and is it taken from stock?
150. Nobody has said whether unused parts of an approved estimate go back to stock, so they stay out of the stock and are not charged.
151. Can the back office register a car for a customer who comes in by phone or in person, since only customers can register cars?
152. Nobody has said a rejected car must be collected, so a car whose estimate was rejected stays in the lists as `rejected` forever.
153. Does the cap of 6 cars per day apply to backdated entries, and should a backdated entry be refused when that day is full?
154. Nobody has said a part's quantity in an estimate must be above zero, so an estimate with a quantity of 0 for a part is accepted.
155. At finishing, parts that were not in the estimate are priced at their current price. Are they taken from stock, and is the call refused if there is not enough?
156. Nobody has said whether a part added on finishing leaves the stock, so it is charged and the stock stays the same.
157. If a car is sold to a new owner, can the new owner register it, and can the old owner's jobs still be seen by the old owner?
158. Nobody has said where the 3000 for a rejection is recorded, so a rejected job keeps `charged_minor` at 0.
159. Is there a limit on how far ahead a booking can be made?
160. Nobody has said a negative quantity is not allowed in an estimate, so an approved estimate with a quantity of -2 for a part adds 2 to the stock.
161. Can `finished_on` be earlier than the day the customer approved the estimate?
162. Nobody has said a finished job's labour may not exceed its estimate, so a mechanic can finish 600 minutes against an estimate of 90 and the customer pays for 600.
163. Should plates be compared ignoring case and spaces, so that "ab 12 cd" and "AB12CD" count as the same plate?
164. Nobody has said where the 2000 for a same-day cancellation is recorded, so a cancelled job keeps `charged_minor` at 0, and the charge appears nowhere.
165. Can a car have two open jobs at once, for example a second booking while the first is estimated?
166. Nobody has said what the `price_minor` of an approval must match, so an approval sent with `price_minor` 1 for an estimate priced at 12000 is accepted, and the job still shows 12000.
167. Is there an upper limit on labour minutes, in an estimate or in the finished work?
168. Nobody has said a longest time a finished car may wait, so a car handed back 365 days after `finished_on` is charged 362000.
169. Does the no-Sunday rule also apply to back-office jobs written down for a past Sunday?
170. Nobody has said an approved part must be used at finishing, so if the finished work leaves out an approved part, its stock stays reduced and it is not charged.
171. If the same Idempotency-Key comes with a different body, what should happen? Is the key scoped per caller or shared across the workshop?
172. Nobody has said what the `price_minor` of a rejection is for, so a rejection sent with `price_minor` 99999 is accepted, and that number is kept nowhere.
173. Can a part be created with zero stock, can a delivery have a quantity of zero, and can a part have a price of zero?
174. Nobody has said cars are not handed back on Sundays, so a car can be handed back on a Sunday.
175. For a past day that already has 6 cars, should a back-office entry be refused or still recorded, since those cars have already come in?
176. Nobody has said a part added at finishing needs stock, so the service charges its price and takes no stock, even when the stock is zero.
177. If a booking attempt is refused (Sunday or full day), should a repeat with the same key be refused again, or can it be retried?
178. Nobody has said the 3000 charged on a rejection is recorded in `charged_minor`, so a rejected job shows `charged_minor` 0.
179. Can two parts have the same name?
180. Nobody has said which holidays the workshop is closed, so a car can be booked in on 25 December.
181. Is there a limit on how far ahead a customer can book, and is there a cut-off time on the booking day after which no booking or cancellation for that day is allowed?
182. Nobody has said a finished job can be finished only once, so the mechanic can finish it again, and the second finish replaces `charged_minor`.
183. When a customer cancels on or after the job's day and is charged 2000, is that stored as the cancelled job's charged_minor, and how is it collected?
184. Nobody has said the 2000 charged on a customer's cancellation is recorded in `charged_minor`, so a job cancelled on its day shows `charged_minor` 0.
185. Are plates compared ignoring case and spaces, so that "ab 12 cd" and "AB12CD" count as the same plate?
186. Nobody has said who may collect a car or that the collector is recorded, so a car leaves with no record of who took it.
187. Is the Idempotency-Key scoped to each caller, and what happens if the same key is sent with a different car or day?
188. Nobody has said a handed-back car cannot be handed back again, so a second hand-back with the same `paid_minor` is accepted and adds the late fee again.
189. Is an admin cancellation on or after the job's day free, since the 2000 charge applies only to customers?
190. Nobody has said a part added at finishing, one that was not in the approved estimate, leaves the stock, so it is priced at its price and the stock is not reduced.
191. If a car is sold or no longer used, may its plate be registered again by someone else?
192. Nobody has said how far ahead a customer can book, so a customer can book a car in for 2040.
193. How long should an Idempotency-Key be remembered, and if the first job has since been cancelled, should a repeat return that cancelled job?
194. Nobody has said a car must be collected, so a finished car that is never handed back is never charged a late fee.
195. Can mechanics still see cancelled or rejected jobs they estimated?
196. Nobody has said a part of the approved estimate left out at finishing goes back to the stock, so its stock stays taken.
197. If a customer or mechanic loses their `api_key`, should it be replaceable, and by whom?
198. Nobody has said a customer may book only for days from today, so a customer can book a car in for a day that has already passed.
199. Must the back office also send an Idempotency-Key when it books a job?
200. Nobody has said a limit on the list, so `GET /jobs` returns every job at once, with no paging.
201. Can the plate of a car ever be freed for another customer, for example when the car is sold? Are plates compared ignoring case, spaces and dashes?
202. Nobody has said finished labour may not be more than the estimate, so 600 minutes of finished labour on an estimate of 30 minutes is accepted and charged for 600 minutes.
203. Should the 14-day limit on `valid_until` be counted from the moment the estimate is sent, to the exact hour?
204. Nobody has said how far back the back office can write a job, so a job can be written for 1 January 1990.
205. Can a mechanic look up a single job by id if it is still booked, or if another mechanic has estimated it?
206. Nobody has said a limit on the parts list, so `GET /parts` returns every part at once, with no paging.
207. Can stock be corrected downward for breakage or a stock count? The brief has no endpoint for it.
208. Nobody has said a job cannot be finished on a Sunday, so a job can be finished with `finished_on` on a Sunday.
209. Are estimates, finishes and hand-backs allowed on Sundays, or does the no-Sunday rule apply only to taking cars in?
210. Nobody has said a car can have only one open job, so the same car can be booked twice on the same day.
211. Is there a maximum for labour minutes or part quantities in an estimate or in the finished work?
212. Nobody has said a car cannot be handed back on a Sunday, so a car can be handed back on a Sunday.
213. Is the 14-day limit on valid_until counted from the moment the estimate is sent, or from the start of that day?
214. Nobody has said the Idempotency-Key is kept per caller, so a second customer who sends the same key gets the first customer's job back.
215. What is the smallest quantity of a part allowed on an estimate or a finish, and can a finish leave out a part from the estimate?
216. Nobody has said a maximum storage charge, so a finished car left for two years is charged 1000 for each day after the third, with no cap.
217. Can a part be withdrawn, renamed or deleted while estimates or jobs still use it?
218. Nobody has said a repeated key must come with the same body, so a repeat with a different car returns the first job and books nothing.
219. Can two parts have the same name, and can a part be delivered with a quantity of zero or a price of zero?
220. Nobody has said how long a key is remembered, so the same key sent a week later books a second job.
221. Nobody has said the Idempotency-Key is required, so a booking without it is accepted and a repeat of it books again.
222. Nobody has said a size limit for the job list, so GET /jobs returns every job ever booked in one answer.
