1. If the hall closes a session, moves it, or cuts its places, what happens to its booked orders, their food and their points, and who makes that decision? (The brief has no way to change or cancel a session.)
2. Nobody has said that household names must be unique, so two households named "Smith" can both be created.
3. If we must close a session at short notice (hall unavailable, emergency), should every order for it be cancelled automatically with its points given back, or should those orders stay booked for another session?
4. Nobody has said a household needs at least one member, so a household created with `members` 0 gets 40 points a month.
5. If a household's valid_until passes, or you move it earlier, while it has a booked order, can that order still be collected, and does it still count for the points and the report?
6. Nobody has said that a household's valid_until must be later than today, so a household created with a valid_until in the past is accepted and can never order.
7. An order for a session next month, booked this month, is paid from which month's points, and can those points be spent before that month starts? What should `points_left` show in that case?
8. Nobody has said that members must be at least 1, so a household created with 0 members gets 40 points a month.
9. When a household books a session in a later calendar month, should the order be checked against that month's points (40 plus 10 per member), or against what is left in the current month? What should `points_left` show in that case?
10. Nobody has said a maximum number of members, so a household declaring 60 members gets 640 points a month.
11. "A household has at most one booked order at a time": does this mean across all sessions, so a household cannot book its next session until its booked order is collected, cancelled or missed?
12. Nobody has said whether a household must still be valid to collect a booked order, so a household whose valid_until has passed can still collect its booked order.
13. If a household's `valid_until` passes after it has booked, can that order still be collected?
14. Nobody has said a maximum number of members, so a household of 60 gets 640 points a month.
15. "A household has at most one booked order at a time": does this mean one booked order in total across all future sessions, or only one per session or per month?
16. Nobody has said whether points are pro-rated, so a household created on 30 June gets the full month's points for June.
17. For the ban on households with missed orders: are the 60 days counted back from today or from the session being booked, and does a missed order stop counting once it is 60 days old?
18. Nobody has said that members must be at least 1, so a household created with 0 members gets 40 points each month.
19. If a household's `valid_until` passes after it has booked, can that order still be cancelled by the household or a volunteer, and do the points come back?
20. Nobody has said that valid_until must be after today, so a household created with a valid_until of last month is stored and cannot order.
21. If a household cannot pay the contribution when collecting, should the food still be handed over? May a volunteer waive the contribution, and if so, should the order still count in the report with a contribution of 0?
22. Nobody has said a household's name must be unique, so the same family can be registered twice, with two keys and two separate sets of points.
23. Does the ban start at exactly 2 missed orders, or also at 3 or more?
24. Nobody has said that members cannot be negative, so a household created with -3 members gets 10 points each month.
25. After `valid_until` passes, should the household's key stop working for everything, or only for ordering?
26. Nobody has said a length limit for note, so a note of any size is stored and returned to the household.
27. Can a booked order be cancelled after its session has started, or in the hour before it becomes `missed`? If yes, does the food go back on the shelves and are the points lost?
28. Nobody has said `valid_until` must be after today when a household is created, so a household can be created already expired and cannot order.
29. Can a household with 2 missed orders still cancel or collect the orders it already has booked?
30. Nobody has said a largest number of members, so a household with 40 members gets 440 points each month.
31. Is the rule "at most one booked order" across all future sessions, so that a household with a booked June order cannot book July until the June order is collected, cancelled or missed?
32. The household's own GET returns the note the back office wrote about it, since nobody has said that field is hidden from the household.
33. For the rule that blocks a household with 2 `missed` orders in the last 60 days: is the 60 days counted back from today, or from the session date of the order being booked? Do we count sessions that ended in that window or sessions that started in it?
34. Nobody has said how far in the future `valid_until` may be, so a household can be registered as valid until the year 9999.
35. Can a household cancel its booked order after its session has started but before it is marked missed? If so, is that a cancellation (points lost, no missed count) or does it count as missed?
36. Nobody has said when a change of members takes effect, so lowering a household from 4 members to 1 takes 30 points off the current month at once, even for orders already booked.
37. For the two-missed block, is "the last 60 days" counted back from today or from the session the household wants to book, and does the block lift by itself as the missed orders age out?
38. A household created on 24 December gets the full month's points (40 plus 10 per member), since nobody has said points are pro-rated.
39. Does the block on a household with 2 `missed` orders stop it from collecting or cancelling a booking it already has, or only from making new orders?
40. Nobody has said when a change of `members` takes effect, so the new number changes this month's `points_left` at once, including for orders already booked this month.
41. May a household take its food when it cannot pay the contribution? If not, what should the volunteer do then?
42. Nobody has said that a household created in the middle of a month gets only the rest of that month's points, so a household created on 20 May gets the full 80 points for May.
43. Can the back office lift the block early, and does the block stop only new bookings, leaving the household's existing bookings free to be collected and cancelled?
44. A PUT that lowers members below the points already spent this month shows points_left as 0, and nothing records the shortfall.
45. Is there anyone who can lift the block for a household with 2 `missed` orders, such as an admin or a volunteer, and in what case?
46. Nobody has said how an `api_key` is replaced or revoked, so a lost or leaked key works for ever.
47. May a volunteer book an order for a household at the hall (a walk-in), or cancel or collect for a household that has no booking?
48. Nobody has said that the note is for staff only, so a household calling GET /households/{id} for itself sees the note the back office wrote about it.
49. Can a household cancel a booked order after its session has started, or after it has ended but before it becomes missed, and does it lose its points in both cases?
50. Nobody has said how a household's name is corrected, since PUT does not accept name, so a typo can only be fixed by creating a new household.
51. If a household's `valid_until` passes after it has booked a session, can it still collect that order?
52. Nobody has said a volunteer can be removed or their key disabled, so a former volunteer keeps every volunteer right.
53. May a volunteer mark an order missed before the hour after the session ends, for example when the household has said it will not come?
54. Nobody has said that a household's list of its own orders leaves out cancelled orders, so it shows them.
55. Should a volunteer ever hand over an order that is already missed, for example to a family that arrives two hours late, and if so from which stock, since its food has gone back on the shelves?
56. Nobody has said how a lost household api_key is replaced, so a household that loses its key is locked out for good.
57. When food is spoiled, damaged or recalled, how should it be taken off the shelves, and who records it? If it was set aside for a booked order, what happens to that order?
58. Nobody has said the `note` is hidden from the household, so a household reading its own record sees what the back office wrote about it.
59. Can an admin correct a mistaken missed status, for example a household that arrived late? If so, do its points come back?
60. Nobody has said what a volunteer gets from GET /orders without ?session_id=, so it returns the orders of all sessions.
61. If a family cannot pay the contribution at collection, should the food still be handed over, and can a volunteer waive or reduce it?
62. Nobody has said that an api_key expires or is revoked, so a volunteer's key works for as long as the service runs, even after they leave.
63. Should a product's `available` count only units still good today, or units good on the day of a session a household could book? If food expires before that session, should households still see it as available?
64. Nobody has said how long a household's record, with its name, members and note, is kept after its `valid_until`, so it is kept indefinitely.
65. Is there a limit on how much one household may take, per order, per session or per month, in units or in value?
66. Nobody has said which volunteer may do what, so any volunteer key can cancel any household's booked order.
67. When a household browses sessions, should it see the stock that will still be good on each session's day, or only the stock for today that `available` shows?
68. Nobody has said how a product is withdrawn, so a product recalled for safety still appears in GET /products with its available count.
69. The brief says the food of a `missed` order goes back on the shelves. Should the food of a `cancelled` order go back on the shelves as well, and at once?
70. Nobody has said a maximum quantity of one product per order, so a household can order every unit of a product in one order if stock and points allow.
71. Which clock decides "today", "the day of the session" and the calendar month for points and reports: UTC as the times are written, or the hall's local time?
72. Nobody has said that a volunteer must check the household when collecting, so a volunteer can collect any booked order by its id.
73. Can a volunteer write off a batch that is spoiled or recalled before the session, and what happens to the orders that had food set aside from it?
74. Nobody has said that product names must be unique, so two products named "Rice" are stored and listed separately.
75. Should the admin key be able to do what volunteers do, such as adding batches or recording collections, or only what the back office does?
76. Nobody has said a maximum quantity of one product per household per session or per month, so a household can take all the units of a product in every session.
77. Is the booking window open at exactly 14 days before the start, and is booking allowed at exactly 24 hours before the start?
78. Nobody has said how an api_key is withdrawn or replaced, so a lost household key works for as long as the household exists.
79. Can a batch be corrected after it is entered, for example a wrong quantity or best-before date, and who may do it?
80. Nobody has said that points cannot be below 0, so a product created with -3 points gives a household 3 points back on each unit booked.
81. A household created in the middle of a month: does it get the full 40 points plus 10 per member for that month, or a share of it?
82. Nobody has said a line's quantity must be at least 1, so a line of -2 units is accepted and lowers the order's points, value and contribution.
83. When an admin changes a household's members in the middle of a month, does its points_left for that month change at once?
84. Nobody has said a lowest number of points for a product, so a product with 0 points can be ordered without spending anything.
85. Can a product's name, points or value be changed or withdrawn after it has been created, and should orders already booked keep their old points and value?
86. Nobody has said that a product with 0 points needs no points from the household, so the household can take every available unit of it.
87. If a household's number of members goes up or down during a month, should its points budget change at once for the rest of that month? What happens to orders already booked if the budget drops below what they spent?
88. Nobody has said a product's points must be above 0, so a product with 0 points can be ordered without any limit from points.
89. Do unspent points carry over to the next month, or do they lapse at the end of the month?
90. Nobody has said that points cannot be negative, so ordering a product with -3 points gives points back.
91. Can a product cost 0 points, or have a value of 0?
92. Nobody has said that a batch quantity must be above 0, so a batch of -5 is stored and reduces the available count of its product.
93. Do unused points carry over to the next month, or do they end with the month?
94. Nobody has said a product's points or value can be changed or removed, so a product entered with wrong points keeps them.
95. Does a household created in the middle of a month get the full 40 points plus 10 per member for that month, or a part of it?
96. Nobody has said that a product can be withdrawn or recalled, so its units stay orderable until their best_before passes.
97. What are the allowed values for `members`, and when a household's `members` changes in the middle of a month, does the new allowance apply at once to that month's points?
98. Nobody has said a maximum quantity per batch, so a batch of 1,000,000 units is accepted.
99. Should a household be able to change the items of a booked order, instead of cancelling it and booking again? If so, what happens to its points and its place?
100. Nobody has said a batch's quantity must be above 0, so a batch of -40 is accepted and reduces `available` by 40.
101. In a household's record, which month does points_left describe: the current calendar month, or the month of the session it is booking?
102. Nobody has said that a batch quantity must be positive, so a batch of -5 units is accepted and reduces available by 5.
103. Must `valid_until` be given when a household is created, can it be in the past, and is there a maximum period a household may be valid?
104. If a volunteer sends the same batch twice, both are stored and the food counts twice, since nobody has said duplicates are refused.
105. Between the end of a session and the moment its order becomes `missed` (one hour later), can the household book a new order for a future session?
106. Nobody has said a batch can be withdrawn when the supplier recalls it, so its units stay `available` and can be set aside for orders.
107. Should the stock shown as available depend on a session, so that food which will expire before that session is not counted? (The products list has no session.)
108. Nobody has said that a batch can be recorded only once, so a volunteer who repeats the same call adds the same food twice.
109. Who may read a household's `note`? Should the household itself see it, or is it for staff only?
110. A batch for a product id that does not exist is stored, and it counts toward no product.
111. Who may read the `note` of a household: the household itself, the volunteers, or only the back office? Should a household ever see it?
112. Nobody has said food that passes its `best_before` is written off or recorded, so it only drops out of `available` and nothing records it as waste.
113. If a product's points or value is changed later, do orders already booked keep their old figures, and is the contribution fixed at booking?
114. Nobody has said that food damaged or spoiled before its best_before can be taken out of stock, so it stays in available until its best_before passes.
115. Who may book on behalf of a household that cannot use the app, and may a volunteer change the items of a booked order?
116. Nobody has said that batches can be corrected or removed, so food found spoiled stays in available until its best_before.
117. Is there a limit on how many units of one product, or how many items in total, a household may take in one order or one session, beyond points and stock?
118. Nobody has said a session can be closed by the hall, so orders keep being booked for a session the hall has closed.
119. Can a product have 0 points, or a value of 0?
120. Nobody has said a latest best_before, so a batch with best_before 2099-01-01 is accepted and its food counts as good until then.
121. Is the contribution rounded down separately for each order, so that the monthly report adds up the per-order amounts rather than rounding the month's total?
122. Nobody has said a maximum shelf life, so a batch with a best_before in 2040 counts as available for years.
123. Can a product have 0 points, or a value of 0, for example free food? Should such products be allowed?
124. Nobody has said a session has a minimum length, so a session can end one minute after it starts.
125. An order line with quantity 0: is it ignored, or does it refuse the whole order?
126. Nobody has said which days the hall is closed, so a session can be set on 25 December.
127. When a booked order is cancelled, should its food always go back on the shelves, including late cancellations where the points are lost?
128. Nobody has said a minimum or maximum session length, so a session from 09:00 to 09:01 is accepted.
129. If an order has a line with a quantity of 0, should we refuse the whole order or just leave that line out?
130. Nobody has said which hours of the day a session may use, so a session can start at 03:00 UTC.
131. If the hall must close and cancel a session that has orders, what happens to those orders: cancelled with their points returned, or something else?
132. Nobody has said the hours the hall is open, so a session can start at 03:00 UTC.
133. Are the 14-day opening and the 24-hour cutoff exact moments counted from `starts_at`, and is each boundary included?
134. Nobody has said that ends_at must be after starts_at, so a session starting at 09:00 and ending at 08:00 on the same day is stored as given.
135. When a household is created or changed, what are the limits on `members` (minimum and maximum), must `note` be filled in, and may `valid_until` be a day in the past or the same day as creation?
136. Nobody has said `places` must be above 0, so a session with `places` 0 refuses every order.
137. When a booking is cancelled, does its food always go back on the shelves, including a cancellation after the 12-hour point when its points are lost?
138. Nobody has said a longest length for a session, so a session can run from 00:00 to 23:59 on its day.
139. What is the shortest and the longest a session may be, given that it is "a few hours"?
140. Nobody has said that places must be at least 1, so a session with 0 places is stored and full from the start.
141. How long can a session last at most, and how short can it be? Is there a rule about how many sessions may run in one week?
142. Nobody has said a household may take only one order per session, so after collecting one order for a session it can book another for the same session if places and stock allow.
143. Can the number of places of a session be changed after orders exist? If so, what happens when the new number is below the orders already booked?
144. Nobody has said that ends_at must be later than starts_at, so a session where both are the same moment is accepted.
145. Can a session's `places` be changed after it is created, and can it be zero?
146. Nobody has said how a session is closed or moved for a holiday or a closed hall, so its booked orders stay booked and nothing tells the households.
147. When a household's key is lost, who may give it a new one, and should the old key stop working at once?
148. Nobody has said an order cannot be cancelled after its session ends, so a booked order whose session is over becomes `cancelled`, not `missed`, and does not count toward the two-missed rule.
149. Food that is damaged, spoiled or entered wrongly has no way to be removed from stock. Should there be a write-off that is recorded, and who may make it?
150. Nobody has said that a session needs at least one place, so a session with 0 places is created and takes no orders.
151. Is there a limit on how much of one product a household can take per order or per month, so that one family cannot take most of the stock?
152. A session created with starts_at already in the past is accepted and is at once a past session, since nobody has said it is refused.
153. When a household is no longer served before its `valid_until`, should it be removed from the system, or only left to expire? What should happen to its booked orders?
154. Nobody has said the contribution must be paid before food is handed over, so food goes out with nothing recorded as paid and the order still shows the contribution.
155. When two batches of one product have the same best_before, which one is set aside first?
156. Nobody has said how a session is cancelled or closed, so there is no way to close a session that cannot open, and its booked orders end as missed.
157. Who can replace a lost or leaked `api_key`, and should a volunteer who leaves the team lose access at once?
158. An order line with quantity 0 is stored as a line of 0 units, since nobody has said it is dropped or refused.
159. A booked order can be collected until one hour after its session ends. Is that hour inclusive, so that collection at exactly that moment is still allowed?
160. Nobody has said a household may be exempt from the contribution, so every order records 10% of its value, including for a household that cannot pay.
161. Is there a minimum or maximum length for a session?
162. Nobody has said whether a cancelled order gives its place back, so the place is given back and the session shows one more free place.
163. When a volunteer lists orders without `?session_id=`, should the call be refused, or should it list all orders?
164. A line of -2 units and another line of 3 units of the same product merge into 1 unit, since nobody has said negative quantities are refused.
165. Should any volunteer be able to cancel or collect any household's order, or only the orders of the session they are working at?
166. Nobody has said what happens to a household's booked orders when it reaches two `missed` orders, so they stay booked and can still be collected.
167. Should a household see the note the back office writes about it?
168. Nobody has said a largest quantity of one product in one order, so one household can book all 40 units of a product in one order.
169. May valid_until be set to a day already past, and what is the smallest number of members a household may have?
170. Nobody has said a maximum number of units of one product per order, so a household can take all 40 units of a product in one order.
171. If a household loses its api_key, how is it replaced, and does the old key stop working at once?
172. Nobody has said a `collected` order can be reversed, and no call reverses one, so a wrong collection stays recorded for good.
173. Who may collect an order: any volunteer, at any session, or only the volunteers working that session?
174. Nobody has said that a quantity must be positive, so a line with quantity -2 is accepted, takes points and value off the order, and puts food back on the shelves.
175. When a missed order goes back on the shelves, should its food return only if it is still good on the day it is put back?
176. Nobody has said a maximum number of lines per order, so one order can hold every product on the list.
177. Nobody has said a volunteer's order list must come with `session_id`, so a request without it returns the orders of every session, past and future, with household ids and items.
178. Nobody has said whether a booked order can be cancelled after its session has started, so a booked order can be cancelled after the session has ended, and its status becomes cancelled, not missed.
179. Nobody has said a maximum number of orders per household over time, so a household can book, cancel, and book again as often as it likes.
180. Nobody has said a report for a month still in progress is refused, so the current month's totals are partial and presented as final.
181. Nobody has said that a household with missed orders can be excused, so no volunteer can lift its ban before its 60 days have passed.
182. When a booked order is cancelled, its food goes back on the shelves at once, even if the session is an hour away, since nobody has said otherwise.
183. Nobody has said that the contribution recorded at collection may differ from the computed one, so the service always records the computed contribution even if the household pays less.
184. An order cancelled after its session has started is cancelled and not missed, and the call is accepted, since nobody has said it is refused.
185. Nobody has said that changes must be recorded, so a PUT to a household overwrites its members, valid_until and note with no record of the old values.
186. Cancelling an order that is already cancelled answers 200 with the same order, since nobody has said it is refused.
187. Nobody has said that a report must wait for its month to end, so a report for the current month shows figures that still change.
188. A cancelled booking frees its place in the session at once, so another household can book it even after the 12-hour mark.
189. Nobody has said that a household's name must be unique, so two households can have the same name.
190. A volunteer can cancel any household's booked order at any time, and nobody has said a reason must be given or recorded.
191. Nobody has said that a household's note has a length limit, so a note of several pages is stored and returned.
192. A volunteer can collect an order before its session starts, since nobody has said the service refuses it.
193. The collect call takes no amount, so the service records that the order was collected but not whether the contribution was paid.
194. A household with 2 missed orders can still have a booked order collected, since nobody has said the ban also stops collection.
195. Nobody has said which volunteer collected or cancelled an order, so no record names the volunteer.
