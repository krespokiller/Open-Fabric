1. For an order whose session is in a later month, does its points check use that month's allowance, or the current month's `points_left`?
2. Nobody has said a volunteer or household must have a name, so a person can be created with an empty name.
3. When a household books a session, do its points come from the month the session starts in, and may it book for next month's sessions before that month's 40 plus 10-per-member points begin?
4. Nobody has said how many members a household may have, so a household registered with 0 members gets 40 points a month.
5. "A household has at most one booked order at a time": does this mean one booked order across all sessions, or one per session?
6. Nobody has said a name may not be empty, so a volunteer or a household can be created with an empty name.
7. Do unused points carry over to the next month, or do they expire at the end of the month?
8. Nobody has said household names must be unique, so two households can share a name.
9. Which month's `points_left` should a household see: the current calendar month, or the month of the session it is booking?
10. Nobody has said that valid_until must be today or later, so a household registered with a date already past is accepted and cannot order.
11. Does a booked order whose session has already ended, but which is not yet marked missed (the one-hour window), still stop the household from booking another order?
12. Nobody has said names must be unique, so a second household with the same name as an existing one is accepted as a separate household.
13. If a household's `members` changes during a month, does its allowance change at once for that month?
14. Nobody has said members must be at least 1, so a household created with 0 members gets 40 points a month.
15. If a household's `members` changes in the middle of a month, should its points for that month change at once, including for orders it already booked?
16. Nobody has said whether valid_until is required, so a household created without one can order for sessions with no end.
17. For the rule that blocks a household after 2 missed orders "from sessions of the last 60 days": counted back from today, from the session dates, or from the day each order became missed?
18. Nobody has said how many members a household may have, so a household created with 0 members gets 40 points a month.
19. If members drop after orders are booked, so the points already spent exceed the new allowance, what does `points_left` show, and may the household still collect its booked order?
20. Nobody has said members cannot be negative, so a household created with -3 members gets 10 points a month.
21. What is the smallest and largest number of `members` a household can have?
22. Nobody has said whether a household's name must be unique, so two households can be registered under the same name.
23. When a household is blocked by its missed orders, does it lose only the right to book new orders, while its existing booked orders stay and it can still cancel them?
24. Nobody has said members must be above 0, so a household created with -3 members gets 10 points a month.
25. Does a household created mid-month get the full month's points, or only part of them?
26. Nobody has said valid_until must be a future day, so a household created with a past valid_until can never order.
27. Can a household's `valid_until` be set to a date that has already passed when it is created or changed?
28. Nobody has said how a household's name is corrected, and the change call takes only members, valid_until and note, so a wrong name stays.
29. Is there any way for staff to lift the missed-order block before the 60 days pass, and who may do it?
30. Nobody has said valid_until may not lie in the past, so a household created with valid_until 2020-01-01 is accepted and can never order.
31. For the rule "2 missed orders from the last 60 days", is the 60 days counted back from today or from the session being ordered, and is the block at 2 or more?
32. Nobody has said how long a volunteer's key stays valid, so a volunteer who has left keeps full access.
33. When a household's `valid_until` passes, can it still see its orders, cancel a booked order, or have a booked order collected?
34. Nobody has said whether a volunteer may see a household's note, so volunteers see the note in full.
35. When the back office cancels a session (hall closed, emergency), what happens to its booked orders: are points given back, is the food returned, and are the orders marked missed or cancelled?
36. Nobody has said a note has a length limit, so a note of any length is stored and returned.
37. Does the missed-order block stop only new orders, or also collecting and cancelling a booking the household already has?
38. Nobody has said a household's key expires or can be replaced, so a lost key works for as long as the household exists.
39. If `valid_until` is shortened to a day before the session of an order already booked, should that order still be collected?
40. Nobody has said whether a change of members applies to the current month, so points_left goes up or down at once.
41. points_left is "what the household can still spend this month": should it show the current calendar month even when the household's next booking falls in a later month, or the month of the session it is booking for?
42. Nobody has said the note is kept from the household, so a household reads the back office's note about itself on GET /households/{id}.
43. Can the back office remove or forgive a missed order, or lift the block before the 60 days pass?
44. Nobody has said which fields a volunteer may read, so a volunteer who reads a household sees its note.
45. Should a household see the back office's `note` about itself, or should only volunteers and admins see it?
46. Nobody has said which month points_left refers to, so it shows only the current calendar month's balance, even to a household booking for next month.
47. Points of an order that is cancelled late, or that is missed, stay spent: do they still reduce points_left for their month, as the brief implies?
48. Nobody has said how an api_key is replaced, revoked or expired, so a key works for as long as the household exists and a lost key cannot be reissued.
49. After a household's `valid_until` passes, or is moved earlier, may it still collect and cancel orders booked for sessions before that date?
50. Nobody has said whether a change of members applies to the current month, so raising members from 2 to 4 adds 20 points to this month's allowance at once.
51. Can a session be cancelled or closed (for example, a holiday)? If so, what happens to its booked orders: their points, their food and their contribution?
52. Nobody has said what happens when a household loses its api_key, and no call issues a new one, so the key given at creation stays valid for as long as the service runs and cannot be replaced.
53. If a household's members change in the middle of a month, does the new allowance apply at once to points_left and to bookings for that month, and what happens when points already spent are more than the new allowance?
54. Nobody has said whether a household can be removed or made inactive, so a household that stops coming keeps its key and its ability to order until its valid_until.
55. May a household be closed before its `valid_until` (moved away, no longer eligible), and if so, what happens to its booked orders?
56. Nobody has said the note is hidden from the household, so a household reading its own record sees what the back office wrote about it.
57. Can a session's `places` or times be changed after it is created? If `places` goes below the number of orders already booked, what should happen?
58. Nobody has said that a volunteer's key stops working when the volunteer leaves, so a former volunteer can keep using it.
59. A household created in the middle of a month: does it get the full allowance for that month, or a part of it?
60. Nobody has said whether a change of members takes effect at once or from the next month, so points_left of the current month changes at once when members is changed.
61. May a booked order be cancelled after its session has started, and if so, do its food and places go back at once?
62. Nobody has said a household whose note says it cannot eat a product is stopped from ordering that product, so the order is booked.
63. What is the shortest and longest allowed session length?
64. Nobody has said whether a product's name must be unique, so two products can share one name in the list.
65. May a household cancel a booked order after its session has started (and before it is marked missed), and if so, is it allowed at all for a volunteer to do the same?
66. Nobody has said a household's valid_until may not be moved before today, so a PUT that sets it to a past day is accepted and the household can no longer order.
67. Is the 24-hour last moment to order inclusive, and is the 12-hour cancellation limit inclusive?
68. Nobody has said product points must be at least 1, so a product created with 0 points can be ordered for free.
69. Should a product's `available` show the units that can be booked for one particular session (good on that session's day), or the units good today as the brief defines it? A unit good today may expire before a later session.
70. Nobody has said whether a product's points can be 0, so ordering a product of 0 points costs a household nothing.
71. When an order is cancelled early, do its food units go back to the shelves and its place go back to the session at once, and does the same hold for a late cancellation?
72. Nobody has said product names must be unique, so two products called "Rice" can both exist.
73. Can a household change the items of a booked order and keep its points, when the change is made more than 12 hours before the session, instead of cancelling and booking again?
74. Nobody has said product points cannot be negative, so an order containing a product with -2 points gives the household 2 points back.
75. A batch is refused when its `best_before` is less than 3 days after today. Is a batch whose `best_before` is exactly 3 days after today accepted or refused?
76. Nobody has said whether a product's points can be negative, so ordering that product gives the household points back.
77. A session "opens for orders 14 days before it starts": is that exactly 336 hours before starts_at, or 14 calendar days in UTC, and is the moment inclusive?
78. Nobody has said a product must cost at least 1 point, so a product with points 0 costs a household nothing to take.
79. May a volunteer cancel any household's booked order, or only one that the household asked them to cancel?
80. Nobody has said value_minor must be positive, so a product created with value_minor 0 adds nothing to an order's value or contribution.
81. Can a batch have a quantity of 0? What should be done when food is spoiled, damaged or miscounted, since the brief has no way to remove or correct a batch?
82. Nobody has said whether a product's value_minor can be negative, so ordering that product lowers the value and contribution of the order.
83. If a household's valid_until passes, or is moved earlier, while it holds a booked order, can it still collect that order and cancel it?
84. Nobody has said a product's points may not be negative, so a product with points -5 raises the household's points_left above its monthly allowance when it is booked.
85. May the back office cancel an order, or book one for a household? The brief gives it no such right.
86. Nobody has said product names must be unique, so two products can both be named "Rice".
87. If food turns out to be spoiled or wrong at handover, what should the volunteer do: swap the item, leave a line out, or hand over part of the order?
88. Nobody has said whether a product can be changed or removed, and no call does either, so a wrong price or a product added by mistake stays as it is.
89. When the back office changes a session's times or places after orders exist, what must happen if the new number of places is lower than the number already booked?
90. Nobody has said value_minor must be above 0, so a product with value_minor 0 gives an order whose contribution_minor is 0.
91. If the back office cancels a session (for example, the hall is closed), what happens to its booked orders: their points, their food, and their status?
92. Nobody has said how to take a product off the list, so it stays listed and can be ordered whenever it has stock.
93. Can a product's `points` or `value_minor` be changed after orders use it? Can a product be taken off the list, and what happens to the booked orders that include it?
94. Nobody has said whether a batch quantity must be above zero, so a batch of -5 units is accepted and lowers the available units of its product.
95. Which fields are mandatory when a household is created, what are the minimum and maximum values of members, and may valid_until be a day that has already passed?
96. Nobody has said how a product is withdrawn, so a product with no food left stays on the list with available 0 and can never be removed.
97. May a session's `places`, `starts_at` or `ends_at` be changed once it has orders?
98. Nobody has said how many units of one product an order can take, so a household can book every unit of a batch in one order if it has the points.
99. Are products with 0 `points` allowed? Are products with 0 `value_minor` allowed?
100. Nobody has said how a batch entered by mistake is corrected or removed, so its food stays counted as available until its best_before passes.
101. Are the note and valid_until of a household visible to the household itself, and to volunteers, or only to the back office?
102. Nobody has said a batch quantity must be above 0, so a batch with quantity 0 is accepted and adds nothing to available.
103. How short and how long may a session be, given "a few hours"?
104. Nobody has said a batch quantity must be positive, so a batch with quantity -5 lowers the available units of its product by 5.
105. Is there a limit on how many units of one product a household may order at once, or in a session, or in a month?
106. Nobody has said which batch goes first when two batches of one product have the same best_before, so the service takes from whichever it finds first.
107. Is the contribution ever reduced or waived for a household (for example for very low income, or because of something written in the note), and if so, who decides?
108. Nobody has said a batch quantity has a maximum, so a batch of 1000000 units is accepted.
109. Does `places_left` count collected and missed orders as taking a place, or only booked ones?
110. Nobody has said a recalled batch can be withdrawn, so it stays available until its best_before.
111. If an order has a line with quantity 0 and other lines with units, should the 0 line be refused or simply dropped?
112. Nobody has said how short a session may be, so a session can end one minute after it starts.
113. If a household cannot pay the contribution at collection, may the volunteer still hand over the food, and is the order then recorded as unpaid?
114. Nobody has said a batch quantity must be a whole number, so a batch with quantity 2.5 is accepted and counts as 2.5 in available.
115. If a product has stock today but every batch expires before a session's day, should an order for that session be refused, or should the product show as unavailable for that session?
116. Nobody has said a batch's product must exist, so a batch for an unknown product_id is accepted and nobody can order it.
117. Does an order whose session has already ended, but which is not yet `missed` (within the one-hour grace), still count as the household's one `booked` order and block a new booking?
118. Nobody has said which days or hours the hall may open, so a session can be created for a public holiday at 03:00 UTC.
119. Must the system record the amount actually paid at collection, or only that the food was handed over?
120. Nobody has said a negative batch quantity is refused, so a batch with quantity -10 lowers available for its product.
121. How are damaged, spoiled or recalled batches taken off the shelves before their `best_before`, and who may do it?
122. Nobody has said which days the hall is closed, so a session can be created for 25 December.
123. Can a household book a session for a later month while it still has a `booked` order for a session that has not happened yet?
124. Nobody has said that a session needs at least one place, so a session with 0 places is created and refuses every order.
125. What contribution_minor should a booked, cancelled or missed order show: the amount it would cost, or 0 because nothing has been paid?
126. Nobody has said a batch must name a product that exists, so a batch with an unknown product_id is accepted and counts toward nothing a household can order.
127. Can a batch's quantity or `best_before` be corrected after it is entered, and what happens to food already set aside from it?
128. Nobody has said which hours of the day sessions may use, so a session can start at 03:00 UTC.
129. Can a booked order be cancelled after its session has started? If so, does its food go back on the shelves, and do its points stay lost?
130. Nobody has said whether a session can be cancelled or its places changed, and no call does either, so a session the hall cannot open still takes orders.
131. Should the points and value_minor of a cancelled or missed order still show the amounts it was booked with, or 0?
132. Nobody has said food can be taken out of stock when it is damaged, spoiled or lost, so such food stays in available until its best_before passes.
133. Can a product's `points` or `value_minor` change, or a product be withdrawn, after households have ordered it, and must existing orders keep their old values?
134. Nobody has said a session must end after it starts, so a session with ends_at equal to starts_at is accepted.
135. For each cut-off (booking opens 14 days before, booking closes 24 hours before, free cancellation until 12 hours before, handover from the session start), should the exact moment be included or excluded?
136. Nobody has said how many orders a household may book in a month, so one household can book every session of the month until its points run out.
137. Can a volunteer hand over only part of a booked order (for example when the household cannot take everything), or is it always all units or nothing?
138. Nobody has said a session must start at an hour when the hall is open, so a session can be set to start at 03:00 UTC.
139. Can a product cost 0 points, or have a value of 0?
140. Nobody has said places must be at least 1, so a session created with 0 places is full from the start.
141. Can handover happen from the exact start time of the session, or only after the session has started?
142. Nobody has said how many units of one product an order may take, so one household can book all the stock of a product if its points allow.
143. Are there products a household may not choose, for dietary, religious or allergy reasons, and if so, how is that recorded and who sets it?
144. Nobody has said how far ahead a session may be created, so a session can be created for a day years from now.
145. Is there a maximum number of units of one product per order, or per household per session, beyond points and stock?
146. Nobody has said how to cancel a session the hall cannot open, so it stays open and its booked orders stay booked.
147. Does a missed order still use up one of the places of its session, or does it free that place?
148. Nobody has said whether a line of 0 units is refused, so an order with a 0-unit line is booked with that line in its items.
149. Is there a limit on how many units of one product, or how many points, a household may take per order or per month, apart from stock and points?
150. Nobody has said a shortest or longest length for a session, so a session can last one minute or several days.
151. Are any households exempt from the 10% contribution?
152. Nobody has said what a volunteer gets when session_id is missing, so GET /orders returns every order of every session.
153. When counting the 2 missed orders that block a household, should the 60 days be counted from the session day, or from the moment each order became `missed`?
154. Nobody has said whether a quantity must be a whole number above zero, so a line of -3 units is booked and lowers the points and value of the order.
155. When two batches of the same product have the same best_before, which one is set aside first?
156. Nobody has said places must be above 0, so a session created with places 0 is accepted and refuses every order.
157. May a volunteer reduce or waive the contribution at the desk when a household cannot pay?
158. Nobody has said an item quantity must be positive, so a line with quantity -1 is accepted and reduces the order's points and value.
159. Can a volunteer or admin lift the block on a household with 2 missed orders, or give it an exception?
160. Nobody has said that a booked order cannot be cancelled after its session starts, so it can be cancelled during the session or up to one hour after it ends.
161. For GET /products, should available show what is good today, or should it be given per session, since a batch that is good today may not be good on the day of the session?
162. Nobody has said how a session is cancelled or closed, so a session the hall cannot open keeps its open places and its booked orders.
163. Who may read a household's `note`: the household itself, the volunteers, or only the back office?
164. Nobody has said a cancelled order's food goes back on the shelves, so its units stay set aside and nobody can order them.
165. Can the back office give a household extra points, or take points away, for one month?
166. Nobody has said whether a volunteer must check who is collecting, so any volunteer can collect any booked order by its number.
167. How is food removed from stock when it spoils, is recalled, or is damaged before its best_before, and who records that?
168. Nobody has said a volunteer's order list must name a session, so GET /orders by a volunteer with no session_id returns the orders of all sessions.
169. What is the smallest and the largest number of `members` allowed?
170. Nobody has said a late cancellation counts as missed, so a household that cancels 1 hour before its session loses the points, is not counted as missed, and can book again.
171. If a household cannot pay the contribution at collection, should the food still be handed over, and should the order still be recorded as `collected`?
172. Nobody has said what happens when a household cannot pay its contribution, so the volunteer can record the collection and nothing is recorded as owed.
173. Can a product's name, points or value be changed or withdrawn after it is created, and should such a change affect orders already booked?
174. Nobody has said a line of quantity 0 is refused when the order has other lines, so the line with quantity 0 is kept in the order's items.
175. May `valid_until` be set to a day already past, when a household is created or changed?
176. Nobody has said a collection is refused when the contribution is not paid, so an order can be collected with nothing paid.
177. What should `contribution_minor` show for a `booked` order (the amount due, or 0)? What should it show for a `cancelled` or `missed` order?
178. Nobody has said whether the amount paid is recorded, so each collection is recorded with its full contribution paid, whatever is taken.
179. When a volunteer leaves, or a household loses its api_key, how is access stopped or the key replaced, and who does it?
180. Nobody has said a maximum number of units of one product per order, so a household can book all 40 units of a product in one order.
181. If a volunteer records a collection by mistake, can it be undone, and by whom?
182. Nobody has said the amount taken is recorded, so the service stores only the calculated contribution_minor and not what was paid.
183. Should a household be able to collect through someone else, such as a neighbour or a family member, and should a volunteer be able to collect for a household that is not present?
184. Nobody has said what a volunteer gets when session_id is left out, so the list holds the orders of every session.
185. May the back office see orders, and cancel or collect them, or is it limited to people, products, batches, sessions and the report?
186. Nobody has said a limit on cancelling, so a household can cancel and rebook any number of times and no record is kept against it.
187. If a household arrives after its order has become `missed`, may the volunteer hand the food over anyway, and if so, what status and points apply?
188. Nobody has said which volunteer handed an order over, so a collected order does not show who collected it.
189. Should the monthly report include a month that is still in progress, and should it refuse months in the future?
190. Nobody has said whether lists have a page size, so the list of orders is returned whole, however long it grows.
191. When a volunteer asks for orders without ?session_id, should the service return all sessions' orders, or refuse the request?
192. Nobody has said which month the points of a cancelled order return to, so they go back to the month of the session.
193. Should a household with a booked order whose session has just ended stay unable to book a new order until that order becomes `missed`?
194. Nobody has said a household blocked by 2 missed orders can be unblocked early, so the block lasts until both orders are more than 60 days old.
195. How long should a household's data be kept after its `valid_until` passes or it leaves the programme, and should it be deleted or anonymised?
196. Nobody has said whether a volunteer or admin can lift a household's block early, so the household stays blocked until its missed orders leave the last 60 days.
197. An order line with quantity 0: should the whole order be refused, or should the line be ignored?
198. Nobody has said a household must be present or identified when food is collected, so a volunteer can collect any booked order with only its id.
199. When a cancellation returns points, do they go back to the month the order belongs to, even if that month has already ended?
200. Nobody has said whether a household blocked by 2 missed orders keeps its booked orders, so it still collects them.
201. If the same family is registered twice as a household, which record is correct, and should the duplicate be merged, blocked or kept?
202. Nobody has said what the monthly report answers when month is left out, so the service refuses the call.
203. Is a product allowed to cost 0 points or have a value of 0, and may an order contain only such products?
204. Nobody has said a collected order records whether the contribution was paid, so contribution_minor is recorded as owed on every collected order, paid or not.
205. Which orders may a volunteer see: only the session they name, or any session?
206. Nobody has said a month's report can be requested before the month ends, so the current month shows partial numbers.
207. When a household's api_key is lost or a volunteer leaves, should the key be replaced, and who may ask for that?
208. Nobody has said whether changes are recorded, so the service keeps no record of who collected, cancelled or changed an order or a household.
209. Is there a minimum or maximum length for a session, and a maximum number of places for one session?
210. Nobody has said a household may be exempt from the contribution, so a household in need is charged contribution_minor like any other.
211. Should a household that has expired keep its past orders and points in the monthly report, or is it dropped from the report once its valid_until has passed?
212. Nobody has said PUT must keep valid_until from being set to a past day, so an admin can set yesterday and the household can no longer order.
213. Should a household that was refused for its missed orders still be shown in the monthly report for the months in which it collected food?
214. Nobody has said a report may be asked for a month that is not over, so a report for 2026-12 shows only the orders collected so far this month.
215. Nobody has said what happens to a household with 2 missed orders that already has a booked order, so that order is still collected when it comes.
