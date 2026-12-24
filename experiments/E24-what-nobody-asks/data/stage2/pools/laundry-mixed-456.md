1. Today the customers, balances and open orders are in paper tickets and a notebook. Should we load them into the new service, or start empty? If we load them, what balance and what status should each open order get?
2. Nobody has said whether a customer's name may be empty, so a customer is created with an empty name.
3. How is `ready_by` set for each order: a number of days after the drop-off day, set per service, and does express change it? The 20% late-ready refund depends on it.
4. Nobody has said a phone is required, so a customer can be created with an empty phone.
5. When a customer's balance is refused a collection charge because it would go below -2000, should the collection itself be refused, or should it go through and leave the balance below the floor?
6. Nobody has said a customer's name must be filled in, so a customer is created with the name "" and nothing else is checked.
7. How is `ready_by` set for each order: how many days after the drop-off, for each service, and is express shorter? Do Sundays and closed days count?
8. Nobody has said which characters a phone may contain, so a phone of "call me" is accepted.
9. If a customer's balance cannot cover the extra charge when staff receive their order, should the receive be refused, or should it go through and leave the balance negative?
10. Nobody has said how a phone is written beyond spaces, so "+34 600 111 222" and "600111222" are stored as two different customers.
11. When a receive changes the lines and the extra charge would take a customer below 0 (or below -2000 if they have a collected order), should the receive be refused, or should it go through?
12. Nobody has said a phone must contain digits, so a phone of "call me" is stored as given.
13. If a balance was wrong, or we want to give a goodwill credit, should the back office be able to adjust a balance by hand? If so, who records it and does it need a reason?
14. Nobody has said whether "+44 20" and "0044 20" are the same phone, so they are two different customers.
15. If a customer's balance cannot cover the storage fee at collection, should collection be refused, or should the balance go negative?
16. Nobody has said a name is required, so a customer can be created with an empty name.
17. Does the storage fee raise `total_minor`, or only `charged_minor`?
18. Nobody has said a phone is required, so a customer created with an empty phone is accepted.
19. If staff record a wrong step (wrong lines, wrong day, wrong status), how is it corrected? Who may do it?
20. Nobody has said whether two customers may share a name, so a second customer with the same name is created.
21. A customer's first collected order: does the -2000 allowance cover the storage fee of that same collection, or only calls made after it?
22. Nobody has said two customers cannot share a name, so two customers with the same name are both created.
23. Storage is free for 30 days after the ready day: is the 30th day free and the 31st charged 100, or is the 31st free and the 32nd charged? Do Sundays count as storage days?
24. Nobody has said a customer's name or phone can be changed, so a wrong phone stays wrong.
25. Which orders belong to a report month: those with a drop-off day in that month, those booked in it, or those collected in it?
26. Nobody has said whether a customer's api_key can be replaced, so a customer who loses it cannot get a new one.
27. Are Sundays counted as days in the 30 free days and in the 100-per-day storage charge? Is collection on the 31st day after ready charged 100 for that one day?
28. Nobody has said how a customer gets a new key if they lose theirs, so a customer who loses their key has no way to get a new one.
29. The customer cancellation refund of 50%: is it 50% of `charged_minor` (what was actually taken) or 50% of `total_minor`?
30. Nobody has said how a customer gets a new key, so a customer who loses their key cannot use the app again.
31. Do cancelled orders count in the sales report? If so, at what amount: the 50% we kept, or nothing?
32. Nobody has said whether a member of staff can be deactivated, so a former member of staff keeps working with their api_key.
33. Does a storage fee increase `total_minor`, or only `charged_minor` (and so the sales report)?
34. Nobody has said a member of staff can be removed or lose access, so a former member keeps their key and can still record steps.
35. What does a cancelled order show as `charged_minor` afterwards: zero, or the part the shop kept?
36. Nobody has said a member of staff can be removed, so someone who has left the shop keeps working with their key.
37. In the report, are an order's pieces the ones booked or the ones received?
38. Nobody has said how a walk-in customer books at the counter, so a member of staff who books an order for a customer is refused.
39. What happens to an order that is never collected: does storage keep building up, or is the order forfeited or disposed of after some time?
40. Nobody has said a lowest price, so a service can be saved with a price_minor of 0 or below.
41. The 20% refund for a late `ready`: is it 20% of `total_minor`, and does it reduce `charged_minor`?
42. Nobody has said a service price must be above 0, so a service created with price_minor -300 is accepted and an order for it adds money to the customer's balance.
43. For the 100-piece limit per drop-off day, do we count the pieces booked or the pieces received? If an order is received with more pieces, do the extra count against later bookings that day?
44. Nobody has said how many top-ups a day a member of staff may record, so there is no limit.
45. For the sales report, which date decides an order's month: drop-off, booking, ready, or collection?
46. Nobody has said what a service code may contain, so a code can be any text, with spaces or 500 letters.
47. How is `ready_by` set for each order (how many days after the drop-off day, and is express shorter)? Is a `ready` on the `ready_by` day itself on time?
48. Nobody has said a service can be removed, so a service once created stays on the list forever.
49. Besides Sundays, on which days are we closed (public holidays, Christmas, other closures)? Can a closed day be a drop-off or a step day?
50. Nobody has said whether a balance expires, so unused money stays in it forever.
51. Which orders does the sales report count: every status, or only collected ones? Do cancelled orders count, and with what `charged_minor`?
52. Nobody has said that a service not offered is hidden from customers, so GET /services lists it to them.
53. Is the day of the `booked` step the drop-off day or the day the order was made? This decides how early a receive day may be.
54. Nobody has said a service must be offered to be ordered, so a customer can book a service that is set to `offered: false`.
55. Can a customer book a same-day drop-off after the shop closes? If there is a cutoff time, what is it?
56. Nobody has said whether a customer can get their balance back in cash, so the service has no way to pay it out.
57. At receive, does a line already on the booking keep its booking price? If its quantity goes up, is the extra priced at the booking price or at today's price?
58. Nobody has said that only offered services can be booked, so an order can include a service that is not offered.
59. May staff record a step on a day in the future, or on a day far in the past? If so, what limit?
60. Nobody has said which services a customer may see, so customers get the services that are not offered in GET /services.
61. For storage, do Sundays and closed days count as storage days? Is the first charged day the 31st day after ready, counting from the day after the ready day?
62. Nobody has said whether a service code is case-sensitive, so "Shirt" and "shirt" are two different services.
63. Can staff add a line at receive for a service that is not on the price list or is not offered? If so, who may do it, and at what price?
64. Nobody has said what happens to a line whose code matches no service, so it is booked at a price of 0.
65. At receive, lines that were already on the order: do they keep the booked price, or take today's price? And lines added at receive: today's price?
66. Nobody has said a line quantity must be at least 1, so a line with quantity 0 or -2 is accepted.
67. Is there a maximum storage charge, or a point after which unclaimed clothes are disposed of and the order is closed?
68. Nobody has said whether a service price may be below 0, so a price of -350 is saved.
69. Can a customer book a service marked as not offered? Can an order keep a service after it is switched off?
70. Nobody has said a quantity must be at least 1, so a line with quantity -3 is booked and lowers the total and the pieces.
71. At receive, can staff send a service code that is not on the price list or is not offered? If so, what price is used, and who sets it?
72. Nobody has said an order needs a line, so an order with `lines: []` is booked with a total of 0.
73. If a customer has no collected order yet and their balance cannot cover the storage charge, should collection be refused, or should the -2000 allowance apply at that collection?
74. Nobody has said whether a service must be offered to be booked, so a customer can book a service marked offered false.
75. Can an order have the same service code on two lines? Can an order have no lines? At receive, does a quantity of 0 remove the line?
76. Nobody has said an order needs at least one line, so an order with no lines is booked with a total of 0.
77. Services "added at the counter": who may add one, through which action, and who enters its price? Today only the back office can PUT a service.
78. Nobody has said how many open orders a customer may have, so one customer can book the full 100 pieces of a day.
79. At receive, when a line keeps its code, should its price be the one from booking or the one on the day of receive? And for a new line added at receive, is it the price on the day of receive?
80. Nobody has said whether a quantity must be at least 1, so a line with quantity -2 is accepted and lowers the total.
81. At receive, are the 10-piece discount and the express surcharge worked out again with the same rules, so that dropping below 10 pieces removes the discount?
82. Nobody has said whether two lines with the same code are merged, so they stay two separate lines.
83. Can a service with `offered: false` still be booked by a customer, or sent at receive? Should `GET /services` show it?
84. Nobody has said express orders need a day ahead, so an express order with drop_off today is accepted.
85. At receive, can staff add a service that is no longer offered, or a code that is not on the price list at all?
86. Nobody has said whether an order must have at least one piece, so a booking with no lines is accepted with a total of 0.
87. For the rule that a step's day is never earlier than the previous step's day, is the booking's day the drop-off day or the day it was booked? Can staff receive an order before its drop-off day?
88. Nobody has said a limit per customer for each drop_off day, so one customer can book all 100 pieces of a day.
89. Can staff book an order for a customer who comes to the counter, or must the customer book through the app?
90. Nobody has said there is a cut-off hour for today's bookings, so a customer can book a drop_off for today at 23:59 UTC.
91. The 20% late-ready refund: is it 20% of the total at the moment of ready, or of the total after receive? Does it apply to express orders too? Is being ready on the `ready_by` day itself on time?
92. Nobody has said whether the same code may appear in two lines, so two lines of shirt are kept as two lines.
93. Is there a limit on the days staff may type for a step? May a step day be in the future, or long before today?
94. Nobody has said a cut-off hour for booking, so an order for today is accepted at any hour, even after the shop has closed.
95. Can admin do the counter steps (receive, ready, collected, cancel, top-ups) as well as staff, or only the back office actions?
96. Nobody has said the shop is closed on public holidays, so a booking for 2026-12-25 is accepted.
97. Should two phone numbers count as the same when they differ only by a `+` prefix, a leading `0`, dashes or brackets? For example, `+44 7700 900123` and `07700 900123`.
98. Nobody has said whether express orders need notice, so an express order is accepted for today's drop_off.
99. Can staff book an order for a customer at the counter (for example, a walk-in), or are orders booked only by the customer in the app?
100. Nobody has said which days the shop closes for holidays, so a drop_off on 2026-12-25 is accepted.
101. May the member of staff who received an order also record `collected`? The brief only forbids this for `ready`.
102. Nobody has said what happens to a top-up sent without an Idempotency-Key, so each send adds its cash again.
103. When the counter creates a customer with a phone already on file, should the call return the existing customer or be refused? Can two family members share one phone?
104. Nobody has said what time the shop closes, so a booking for today is accepted after closing.
105. Should the rule that the member of staff who marked an order `ready` cannot receive it also apply to `collected`, so the same person cannot mark both?
106. Nobody has said a limit on top-ups per day, so the same customer can be topped up any number of times in a day.
107. The shop may have only one member of staff on a shift. Is it intended that an order then cannot become `ready` until a second person is in, or should there be an exception?
108. Nobody has said how long an Idempotency-Key is remembered, so a key used a year later returns the answer of the first call.
109. For the rule that a step's day is never earlier than the step before, what is the day of the booking? Is it the drop-off day or the day it was booked? Can a receive be recorded before the drop-off day?
110. Nobody has said which public holidays the shop is closed, so a drop_off on 2031-12-25 is accepted.
111. Can a top-up be recorded on a Sunday, when the shop is closed?
112. Nobody has said which member of staff recorded a top-up, so the top-up is stored with no member of staff.
113. Does the top-up limit of 50000 include the 10% gift? Does the 20000 limit apply to the cash amount or to cash plus gift?
114. Nobody has said a key is tied to one kind of call, so a new order sent with the key of an earlier top-up returns that top-up's answer and books nothing.
115. Is there a limit on how far back or forward staff can date a step?
116. Nobody has said how many open orders one customer may have, so one customer can book all 100 pieces of a day.
117. Do the 10000 gift threshold and the 20000 back-office limit apply to the cash amount only? Does the 50000 balance limit count the gift?
118. Nobody has said what happens to a top-up sent without an Idempotency-Key, so each copy of the request adds the cash again.
119. Is there a maximum number of pieces in one order, or only the 100-piece limit per drop-off day?
120. Nobody has said a retry with the same key must carry the same body, so a repeated key with amount 9000 instead of 5000 adds 5000 only.
121. Can the member of staff who received an order also record its collection? Does the rule that the `ready` marker cannot be the receiver also apply to `collected`?
122. Nobody has said how long an Idempotency-Key is remembered, so a key sent a year later returns the first answer.
123. Does the 50000 balance limit also apply to back-office top-ups?
124. Nobody has said what happens to a new order sent without an Idempotency-Key, so each copy of the request books another order and takes its total from the balance.
125. Does the 100-piece limit count pieces as booked only, or as received? If a receive has more pieces than booked, may it use up the room of later bookings that day?
126. Nobody has said what happens to a key whose first call was refused, so a retry with that key is refused again even when the balance has since room for it.
127. Does a cancellation change `staff_id`, or only the steps do?
128. Nobody has said whether an Idempotency-Key is kept per endpoint, so the same key sent to a top-up and then to an order returns the top-up's answer for the order.
129. Should the 10% gift be rounded with the same half-cent-up rule as the prices?
130. Nobody has said how long an Idempotency-Key is remembered, so a key is remembered forever.
131. Is the drop-off window counted from the UTC date or from the shop's local date? Late in the evening these differ.
132. Nobody has said a top-up records which member of staff took the cash, so the top-up does not show who took it.
133. Every fifth collected order adds 500: is the count from the customer's first order ever, and does it include the orders in the notebook?
134. Nobody has said whether a top-up or an order without an Idempotency-Key is refused, so it is applied each time it is sent.
135. Is an `Idempotency-Key` scoped per endpoint, or is one key shared across top-ups and orders for the same caller?
136. Nobody has said how ready_by is set when an order is booked, so an order has no ready_by, is never late, and never gives back the 20%.
137. Can a customer book a drop-off for today after the shop has closed for the day, or is there a cut-off time?
138. Nobody has said top-ups are listed anywhere, so after a top-up the only record is the new balance.
139. For a top-up, does the 10% gift count toward the 50000 limit? If a customer owes money (negative balance), does the top-up pay the debt first, and is the gift computed on the full cash amount?
140. Nobody has said whether a refused call keeps its Idempotency-Key, so a refused order sent again with the same key gets the same refusal.
141. If the same key comes back with a different amount or a different order, what should happen?
142. Nobody has said a receive day cannot be before the drop_off day, so an order can be received days before the customer's drop_off.
143. Is "30 days from today" inclusive, so that today plus 30 days can be booked?
144. Nobody has said a balance expires, so a customer's credit stays forever however long since their last visit.
145. Which actions can the admin key perform besides those listed? In particular: receive, ready, collect, cancel, and the day list for all orders.
146. Nobody has said whether an order can be received on a day before its drop_off, so an order for 2031-05-10 can be received on 2031-05-08.
147. If the first attempt with a key was refused (for example, for insufficient balance), should a repeat with the same key get that refusal again, or be processed as a new request?
148. Nobody has said a received order must have pieces, so staff can receive an order with no lines and its whole charge is given back.
149. Does the shop close on public holidays (for example 25 December)? Should those days be refused as drop-off and step days too?
150. Nobody has said who may collect an order, so staff can mark it collected with nobody from the customer's side present.
151. When a member of staff leaves, how is their access removed? What happens when a customer loses their key?
152. Nobody has said when ready_by is set, so it is empty on every order and the 20% refund for late ready never applies.
153. Is the `Idempotency-Key` required on every top-up and order, and what should happen if it is missing?
154. Nobody has said the member of staff who collects an order cannot be the one who received it, so the same member can receive and collect it.
155. Is an order's express 40% charged on the price after the 10% bulk discount, as the brief's wording suggests, or on the full price? Please confirm.
156. Nobody has said the member of staff who collects cannot be the one who received the order, so the same person can receive and collect it.
157. Can a customer's name or phone be corrected after creation? If so, who may do it?
158. Nobody has said whether the member of staff who received an order may mark it collected, so they may.
159. Which differences in a phone number count as the same phone: a country code (+44 against 0), dashes, brackets, or a leading zero?
160. Nobody has said a longest time we keep clothes, so an order ready for a year keeps adding 100 for each day past the 30 free days.
161. Which date puts an order in a report month: drop-off, booking, ready, or collected? Is this date fixed once the order is made?
162. Nobody has said the customer is told when an order is ready, so the service sends no message.
163. Should a customer's own order list leave out cancelled orders, and in what order should it show them?
164. Nobody has said how long clothes may wait after they are ready, so a ready order that is never collected keeps adding 100 a day without limit.
165. When staff create a customer with a phone that already exists, should they get an error or the existing customer?
166. Nobody has said what happens when the storage charge is more than the balance at collection, so the collection is refused and the order stays ready.
167. Does the sales report count booked, received, ready and cancelled orders, or only collected ones?
168. Nobody has said an order that is never collected is ever closed, so it stays ready forever with no storage fee and no refund.
169. Can express be added or removed after booking, or at receive? If the express flag changes, is the 40% charge recalculated?
170. Nobody has said whether the 500 loyalty credit is limited by the 50000 balance cap, so a fifth collection can take the balance above 50000.
171. When a member of staff leaves, should their key stop working at once, and who may deactivate a member of staff?
172. Nobody has said a cancelled order cannot be cancelled again, so a second cancel from the drop_off day on gives back 50% of its total again.
173. Does the 500 loyalty bonus count in the sales report, or only the orders' `charged_minor`?
174. Nobody has said storage has a longest time, so an order collected 200 days after it became ready is charged 17000 for storage.
175. Is an order with no lines, or a line with quantity 0 or less, allowed? Is there a minimum number of pieces for a booking?
176. Nobody has said whether a second cancel of the same order is refused, so it answers as cancelled again and gives nothing back a second time.
177. If a customer loses their `api_key`, how is a new one issued?
178. Nobody has said whether a staff cancellation counts as a step, so staff_id stays with the member who recorded the last step before it.
179. If the first call with an `Idempotency-Key` was refused (for example for lack of balance), should a retry with the same key be refused again, or may it succeed?
180. Nobody has said a cancellation needs a reason, so no reason is recorded for it.
181. If a customer brings clothes after the drop-off day, is there any fee or change in price?
182. Nobody has said which day a customer's cancellation counts on, so the current UTC day of the call is used.
183. All days are counted in UTC. Is it acceptable that "today" changes in the afternoon or evening local time, or do you want booking days to follow the shop's local time?
184. Nobody has said which day a report counts an order by, so the report counts the orders booked in that month.
185. If the same `Idempotency-Key` comes with a different body, should it be refused, and how long should keys be kept?
186. Nobody has said staff may receive only offered services, so the counter can record a service that is not offered.
187. Should a customer's own list of orders also leave out cancelled orders and put express orders first?
188. Nobody has said which day places an order in a report month, so it is counted in the month of its drop_off.
189. Is an `Idempotency-Key` scoped to one endpoint, so the same key on a top-up and on an order counts as two different requests?
190. Nobody has said whether the report counts cancelled orders, so a cancelled order with 50% kept is counted with that kept amount in revenue.
191. Do existing customers' prepaid balances and open orders from the paper tickets and notebook come in at go-live, and do the collected orders from before go-live count toward the fifth-order 500 bonus?
192. Nobody has said which orders the report counts, so a cancelled order is counted in orders and pieces.
193. Which variations of a phone count as the same phone: a plus sign, a country code, dashes, a leading zero?
194. Nobody has said whether cancelled orders count in the report, so a cancelled order is counted with its pieces.
195. Is there a maximum quantity for one line or for one order?
196. Nobody has said what GET /orders returns without a drop_off, so it returns every order of every day.
197. When staff create a customer with a phone already on file, should the existing customer be returned, or should it be refused?
198. Nobody has said which month an order belongs to in the report, so an order with drop_off 2031-05-30 and collected in June counts in May.
199. Can a customer's name or phone be changed afterwards, and can two customer records be merged or removed when they are duplicates?
200. Nobody has said whether booked orders not yet collected count in the report, so they count at the charge taken when booked.
201. When a member of staff leaves, should their key be revoked or replaced? Who asks for this?
202. Nobody has said whether express is limited to some services, so an express order can contain any service.
203. May a customer see their own cancelled orders and the express-first order in their list, or should the list show the same things to customers as to staff?
204. Nobody has said what a list without drop_off returns, so it returns the orders of every day.
205. If we lose or damage a received order, how should the customer be compensated, given that nobody can cancel an order once it is received?
206. Can a booking or a receive contain a line with quantity 0, or the same service code twice on one order?
207. Can express be changed at receive, or is it fixed at booking? Does express change the drop-off day?
