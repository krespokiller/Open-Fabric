1. When a customer puts cash on their balance, should that count as income in the sales report, or only the money taken when an order is paid?
2. Nobody has said a name rule, so a person can be created with an empty name, or with a name of any length.
3. If the back office cancels a performance that has already started, or whose tickets were partly used at the door, should every paid order still get its full total back?
4. Nobody has said that two performances cannot start at the same time, so a second performance with the same starts_at is created and both sell seats on the one stage.
5. Must every buyer have a customer account with a balance, or may the counter sell a seat to someone with no account and take cash on the spot?
6. Nobody has said a name cannot be blank, so the counter can create a customer with an empty name.
7. When money goes back to a customer's balance after a cancellation, should it count as given back in the report, even if the customer never spends it?
8. Nobody has said names must be unique, so two customers with the same name are created as two separate people.
9. Does the back office ever need to refund one order on its own (for example for a customer complaint, illness, or a seating problem), and if so, how much and to whom?
10. Nobody has said how soon a performance may start after it is created, so one starting one minute from now is accepted and can be sold for that minute.
11. Should the back office be able to place, pay for, or cancel an order for a customer (for a counter sale, a mistake, or a complaint), and if so, may it override the 24-hour cutoff or the refund share?
12. Nobody has said who may be a friend, so any customer the counter marks as a friend gets the 10% discount with no proof of membership.
13. If a paid order is later cancelled, or its performance is cancelled, should its tickets still count as sold in the report for the month the performance starts?
14. Nobody has said what a customer gets when `friend` is left out, so such a customer is stored as not a friend.
15. Can two performances overlap or fall on the same day at our one stage, and must there be a gap between them for setting up or cleaning?
16. Nobody has said that on_sale_at must come before starts_at, so a performance with on_sale_at after its starts_at is created and nobody can ever order for it.
17. Should a customer be able to cancel some seats of a paid order, or swap seats, instead of cancelling the whole order?
18. Nobody has said a friend can stop being one, and no call changes it, so a friend stays a friend for good.
19. How early before the start may ushers let people in? From when do the doors open?
20. Nobody has said a friend can stop being one, and no call changes it, so a friend stays a friend for good.
21. Can a performance be changed after it is created (its title, times, rows, seat counts, or prices), and if so, what happens to orders already made for it?
22. Nobody has said that on_sale_at must be in the future, so a performance with on_sale_at in the past is on sale at once.
23. May the title, times, rows, or prices of a performance be changed after it is created, or after seats are sold, and what happens to orders already made?
24. Nobody has said an api_key can be replaced, so a customer who loses their key has no way to get a new one.
25. If a ticket has already been used at the door and is scanned again, should the second scan be refused, or accepted as a second entry?
26. Nobody has said a customer can be blocked, so a customer who has their key can keep ordering and paying for good.
27. Must `on_sale_at` come before `starts_at`, and is it acceptable for `on_sale_at` to be in the past when a performance is created?
28. Nobody has said that a title is required or unique, so two performances with the same title and starts_at are both created.
29. Can two performances share the stage at overlapping times, or must there be a gap between them (for example for a changeover)?
30. Nobody has said an api_key expires, so an usher's key still opens the door after the usher has left.
31. Is there ever an exception to the rule that no ticket is accepted more than 20 minutes after the start, for example a manager's approval for a late arrival?
32. Nobody has said a lost customer key can be replaced, so a customer who loses it has no way to order again.
33. Do top-up payments count as income in the sales report, and if so, in which month: the month of the top-up, or only when the balance is spent on a ticket?
34. Nobody has said that a performance needs at least one row, so `"rows": []` creates a performance with no seats and seats_free 0.
35. Are some seats kept back (for staff, access, or artists) so that they are never sold, and how should they show in the seat plan?
36. Nobody has said an usher may enter only at performances they work, so one usher's key can scan tickets for every performance.
37. Can any usher scan tickets for any performance, or should each usher only work the performances they are assigned to?
38. Nobody has said a top-up cannot be 0, so a top-up of 0 cents is accepted with `201` and leaves the balance unchanged.
39. Can unused balance ever be paid back to a customer in cash or outside the app, and if so, how is that money shown in the report?
40. Nobody has said how many seats a row may have, so a row with 0 seats is accepted and adds nothing, and a row with 500 seats is accepted.
41. Does the theatre give complimentary seats, and should they go through the system as orders at no charge?
42. Nobody has said a top-up must be more than zero, so a top-up of -2000 is accepted and takes the balance down by 2000 cents.
43. Should a ticket for one performance be refused if it is scanned at another performance?
44. Nobody has said a top-up cannot be negative, so a top-up of -5000 takes money off the balance, possibly below zero.
45. Can the back office take money off a customer's balance (a correction or a negative top-up), and if so, can the balance go below zero?
46. Nobody has said that a row name must be one letter, so a row named "AA" is accepted and its seats are AA1 to AA12.
47. Should sales close before a performance starts (for example some minutes before), or stay open until it starts?
48. Nobody has said a top-up needs an Idempotency-Key, so a top-up sent without one is added every time it is sent.
49. Should ushers see the ticket codes and the customers' orders when they look up an order, or only whether a seat is sold?
50. Nobody has said a top-up needs an `Idempotency-Key`, so a top-up sent without one is added each time it is sent.
51. Should a top-up of zero or less be refused, and what is the smallest top-up we accept?
52. Nobody has said that a price must be more than 0, so a row priced at 0 is accepted and its seats sell for 0 cents.
53. Is there a maximum number of rows, seats per row, or seats per performance?
54. Nobody has said a top-up must record who took the cash, so the top-up is saved with only the customer and the amount.
55. Can the back office cancel a performance after it has started, and if so, what happens to the tickets already used?
56. Nobody has said a performance title may not be empty or repeated, so two performances with the same title and start time are both created.
57. When a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should only the part that fits be added?
58. Nobody has said that a performance can be corrected or deleted after it is created, and there is no endpoint for it, so a wrong time or price stays until the performance is cancelled.
59. May `on_sale_at` be later than `starts_at`, or equal to it, and what should happen then?
60. Nobody has said a performance cannot overlap another one, so two performances can be set to start at the same time on the one stage.
61. Can a customer cancel a held order after the performance has started?
62. Nobody has said performances may not overlap, so two performances with the same `starts_at` both sell seats for the one stage.
63. If the same top-up `Idempotency-Key` comes back with a different amount, should we return the first top-up, or refuse the call?
64. Nobody has said what a cancelled performance shows, so GET /performances still shows its seats_free as it was before the cancellation.
65. Before `on_sale_at`, should ordinary customers see the performance and its seat plan, and should friends see it during their 48 hours?
66. Nobody has said a performance must have at least one row, so a performance created with no rows is accepted and has no seats.
67. Should the back office be able to cancel or refund a single order on its own, for example after a complaint, a double charge or an illness? If so, on what terms?
68. Nobody has said `on_sale_at` must come before `starts_at`, so a performance with `on_sale_at` after `starts_at` is accepted and never sells a seat.
69. If the same order `Idempotency-Key` comes back with different seats or a different performance, should we return the first order, or refuse the call?
70. Nobody has said that customers are told when a performance is cancelled, so the service sends nothing and customers learn of it only when they arrive.
71. Should customers see performances that have already started, or that are cancelled, in the list of performances?
72. Nobody has said a row must have at least one seat, so a row with 0 seats is accepted and adds nothing to the plan.
73. Will the back office ever need to change a performance after it is created (its time, title, rows or prices)? If so, what happens to orders already sold?
74. Nobody has said `on_sale_at` cannot be in the past, so a performance with `on_sale_at` in the past is on sale at once.
75. If the same order `Idempotency-Key` comes back after the first order has expired or been cancelled, should we still return that order?
76. Nobody has said that a performance cannot be cancelled after it has started, so cancelling it refunds every paid order in full, including those whose tickets were used at the door.
77. For a cancelled performance, what should `seats_free` show, and what should each seat show in the seat plan?
78. Nobody has said how many seats a row can have, so a row of 500 seats is accepted.
79. Can two performances be on the same day on our one stage, such as a matinee and an evening show? If so, how much time must there be between them?
80. Nobody has said a row may not be empty, so a row with 0 seats is accepted.
81. Can a person's friend status be removed or added after they are created, and if so, should that change apply to orders already held?
82. Nobody has said that a customer's name is required, so a customer with an empty name is created.
83. For the rule about a free seat left alone, which seats count as neighbours: only the next number in the same row, or are there aisles or gaps that split a row?
84. Nobody has said a seat cannot be priced at zero, so a seat priced at 0 cents is sold for nothing.
85. Must on_sale_at always be before starts_at? May a performance go on sale at once, with on_sale_at already in the past when it is created?
86. Nobody has said a price must be above 0, so a row with `price_minor` 0 is accepted and its seats are sold for nothing.
87. Can a customer cancel a `held` order after the performance has started, since the brief only stops them from paying it?
88. Nobody has said that two customers may not share a name, so two customers with the same name are created with two different ids.
89. Does the rule about a free seat left alone apply only when an order is made, or also when cancelled or expired seats leave a seat alone?
90. Nobody has said row names are unique regardless of case, so rows "A" and "a" are both accepted.
91. Before on_sale_at (and before the friends' 48 hours), should customers be able to see the performance and its seat status, or should they be hidden until then?
92. Nobody has said what a row name looks like, so the rows "a", "A" and "AA" are all accepted, and "a" is a different row from "A".
93. Can people be let in before the performance's `starts_at`, or only from the start time onwards?
94. Nobody has said what happens to a customer created without the friend field, so it is stored as not a friend and pays full price.
95. When a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should the part up to the limit be accepted?
96. Nobody has said seat names must be unique across rows, so row "A" with 12 seats and row "A1" with 2 seats both produce a seat "A11".
97. Can a customer place several orders for one performance to get around the rules, for example 4 seats and then 2 seats to keep the friend discount, or is that not allowed?
98. Nobody has said a largest number of seats per row, so a row of 100000 seats is accepted.
99. If an usher scans a ticket that has already been used, should the door refuse it, or allow it as a re-entry?
100. Nobody has said how a friend stops being a friend, and there is no endpoint for it, so a person marked as friend keeps 10% off for good.
101. What are the smallest and largest amounts for one top-up, and may a correction be entered as a negative top-up?
102. Nobody has said how soon a performance must start after it is created, so one that starts a minute from now is accepted.
103. In a row, what does "right beside" mean? Are there aisles that split a row into separate blocks, and if so, which seats are on either side of them?
104. Nobody has said a seat name must exist, so an order for seat Z9 in a performance with no such seat is accepted and sold.
105. Should ushers be able to see the ticket codes in `GET /orders/{id}`, given that an usher could then enter with a code from any order?
106. Nobody has said that a customer can be blocked, so a customer who resells or abuses seats keeps their key and can keep ordering.
107. If a top-up is repeated with the same key but a different amount, or with the same key for a different customer, what should happen?
108. Nobody has said on_sale_at must come before starts_at, so a performance with on_sale_at after its start can never be ordered.
109. Should the rule that no free seat may be left alone ever be overridden, for example for a group the back office seats by hand, or for wheelchair spaces?
110. Nobody has said a page size, so `GET /performances` returns every performance ever made, past and cancelled, in one list.
111. If an usher marks a ticket as used by mistake, may the entry be undone, and who is allowed to do it?
112. Nobody has said how a lost or leaked api_key is replaced or revoked, so the old key works for good.
113. If an order is repeated with the same key but different seats or a different performance, should the first order be returned, or the call refused?
114. Nobody has said on_sale_at cannot already be past, so a performance created with an on_sale_at earlier than now is on sale at once.
115. Are there seats that we never sell, such as seats kept back for disabled access or for the theatre's own staff? If so, how should they appear in the seat plan?
116. Nobody has said a performance cannot be cancelled after it has started, so cancelling a running or finished performance is accepted, and each of its paid orders gets its whole total back.
117. What should happen when an usher or customer leaves, or loses their key: must we be able to revoke or replace an `api_key`, and does that need a back-office action?
118. Nobody has said that a top-up must be more than 0, so a top-up of 0 is accepted and changes nothing.
119. If the first call with a key was refused (for example because seats were taken), may the same key succeed later once the seats are free?
120. Nobody has said a performance can be changed, so a wrong time, title, price or row cannot be corrected after it is created.
121. Can the balance be used for any performance, and does it ever expire?
122. Nobody has said what `seats_free` shows for a cancelled performance, so every seat counts as free although nobody can order it.
123. Should a paid order that was later cancelled by the customer still count in `tickets_sold` for the report month?
124. Nobody has said that a top-up must be more than 0, so a top-up of -5000 is accepted and can take the balance below zero.
125. How long must an Idempotency-Key be remembered for orders and top-ups?
126. Nobody has said a performance can be cancelled only before it starts, so the counter can cancel a performance that has already happened.
127. Can a customer ever get cash back for money on their balance? If so, who handles it, and under what rule?
128. Nobody has said what happens to an order sent without an `Idempotency-Key`, so it is made as a new order each time, and a second one is refused while the first is held.
129. Should the paid tickets of a performance cancelled by the back office still count in `tickets_sold` for the report?
130. Nobody has said what a top-up without Idempotency-Key does, so a retried top-up adds the money again.
131. Can the friend flag be granted or removed after a person is created, and if so, should that affect only later orders?
132. Nobody has said that customers are told when a performance is cancelled, so they learn it only when they check.
133. When a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should only the part up to 100000 be accepted?
134. Nobody has said what happens when an `Idempotency-Key` is used again with different seats, so the first order is returned with its first seats and the new seats are ignored.
135. When the lone-seat rule is checked, do seats held by orders that are still `held` count as taken, and does a seat that is alone only because of an expired or cancelled hold count as already alone?
136. Nobody has said what a retried order without Idempotency-Key does, so the second call is refused, because the first order is still held.
137. If a customer or usher loses their key, who issues a new one, and should the old one stop working at once?
138. Nobody has said how many performances the list returns, so every performance ever created is listed, past ones included.
139. Are top-ups of zero, negative or very large amounts ever allowed? Is there a minimum amount per top-up?
140. Nobody has said how long an `Idempotency-Key` is remembered, so a key used once returns the same order for ever.
141. Can one order take seats from more than one row, and if so, is the lone-seat rule checked row by row?
142. Nobody has said that a paid order cannot be paid again, so a second pay call on it takes the total from the balance a second time.
143. Can a person be deactivated or removed (for example an usher who has left), and what happens to their past orders and entries?
144. Nobody has said performances are hidden before they go on sale, so a customer sees a performance and its free seats before on_sale_at.
145. If a top-up is sent again with the same key but a different amount, should we refuse it or return the first top-up?
146. Nobody has said when a ticket can first be scanned, so an usher can let someone in days before the show.
147. Can a row be priced at 0 (complimentary seats), or must every row have a price above 0?
148. Nobody has said that a customer can take unused balance back in cash, so the money stays on the balance until it is spent on seats.
149. Can a customer take cash out of their balance, and if so, who does it and how is it recorded?
150. Nobody has said a seat must exist in the plan, so an order for seat Z9 at a performance that has no Z9 is created.
151. If an order is sent again with the same key but different seats or a different performance, should we refuse it or return the first order?
152. Nobody has said a ticket can be scanned only once, so scanning a used ticket again is accepted and records a new `entered_at`.
153. Should the performance list and the seat plan show performances that have already started or been cancelled, or only upcoming ones?
154. Nobody has said that the back office can cancel one customer's order, so the back office has no call to cancel an order for a customer who asks at the counter.
155. Can a performance be cancelled after it has started? If so, should its used tickets and paid orders still be refunded in full?
156. Nobody has said a customer can cancel some seats of an order, so a customer who wants two of four seats back must cancel the whole order.
157. If the first attempt with a key was refused, for example because a seat was taken, should a retry with the same key be tried again when the seats are free, or refused as well?
158. Nobody has said a code must belong to the performance named in the call, so a ticket for another performance is accepted at this door.
159. What should `GET /performances/{id}/seats` show for the seats of a cancelled performance: `free`, `sold`, or something else?
160. Nobody has said that a ticket can be scanned only close to the start, so a ticket scanned three days before the start is accepted, and the customer can still cancel the order for a refund.
161. Should a cancelled performance ever be reinstated?
162. Nobody has said a held order can be cancelled only before the start, so a customer can cancel a held order after the performance has begun.
163. If a customer pays at the exact minute the hold ends, is the order still held and payable, or is it already expired?
164. Nobody has said a used ticket blocks cancelling, so a paid order whose tickets were scanned is cancelled and refunded like any other paid order.
165. Can a cancelled performance be reinstated, and if so, should its cancelled orders come back as well?
166. Nobody has said that a ticket can be scanned only once, so a ticket already used is accepted again and its entered_at is replaced by the new time.
167. Should customers be told when a performance is cancelled or an order expires, and who tells them?
168. Nobody has said an order must carry an Idempotency-Key, so an order sent without one is made every time it is sent.
169. Are there limits on the number of rows, seats per row or price per seat? Is a seat allowed to cost nothing?
170. Nobody has said a scanned ticket stays counted after its order is cancelled, so a ticket scanned at the door and then cancelled drops out of `tickets_used`.
171. From what time may ushers accept tickets: any time before the start, or only from a set time before it?
172. Nobody has said that a code must belong to the performance being entered, so a code for another performance is accepted at this door and marked used.
173. Are row names always a single letter? Are they case-sensitive, so that "a" and "A" count as the same row?
174. Nobody has said a paid order whose ticket was already scanned cannot be cancelled, so a customer whose ticket was scanned can still cancel and get the refund.
175. Must an usher be assigned to a performance, or may any usher accept entries for any performance?
176. Nobody has said ushers may not see ticket codes, so any usher who reads `GET /orders/{id}` sees every code of that order.
177. If a person's friend status is removed later, should their held orders keep the discount they were given, and should future orders lose it?
178. Nobody has said which ushers may see order details, so any usher calling GET /orders/{id} sees every ticket code of that order.
179. If a ticket was accepted by mistake, may an usher undo that entry, and who may do it?
180. Nobody has said tickets can be scanned only from the start, so a ticket can be scanned hours before the performance begins.
181. Should customers be told by the system (by email or text) when an order is cancelled or refunded, or when a performance is cancelled? Or is that done by hand?
182. Nobody has said a month must be a real month, so a report for `2031-13` is accepted and returns zeros.
183. What should happen when a ticket code for one performance is scanned at the door for another performance?
184. Nobody has said what happens to the tickets of a cancelled order, so GET /orders/{id} still shows their codes and used flags after the cancellation.
185. How long should we keep records of customers, orders and tickets, and should a customer's data ever be deleted on request?
186. Nobody has said a ticket can be scanned only once, so a code scanned a second time is accepted again and gets a new entered_at time.
187. May ushers look up any order with GET /orders/{id}, and should they see ticket codes or only whether each ticket is used?
188. Nobody has said how many performances a list returns, so GET /performances returns every performance ever entered, with no paging.
189. Can a customer cancel a held order after the performance has started?
190. Nobody has said a code must belong to the performance named in the call, so a code for another performance is let in at this door.
191. In the report, when a customer cancels a paid order and part of the money is kept, should that order's tickets count as sold and used, or only the money?
192. Nobody has said what a refused call answers, so every refusal answers 400 with the same message.
193. In the report, should money given back to a customer's balance count as given back at the time of cancellation, even though it stays in the theatre until it is spent?
194. Nobody has said an usher cannot read codes, so any usher who reads an order sees every ticket code in it and can scan them in.
195. Should money put on balances by top-ups count as income in the report, or only money spent from balances?
