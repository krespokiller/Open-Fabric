1. The notebook holds prepaid money for current customers. Should those balances be moved into the new system at go-live, and if so, at what amount per customer? Or do all balances start at 0?
2. Nobody has said a cut-off hour for bookings on the same day, so a customer can book a drop_off for today at 23:59 UTC.
3. How is `ready_by` set for each order? Is it a fixed number of days after the drop-off day, and does an express order get an earlier one?
4. Nobody has said a member of staff can be removed, so a member of staff who has left keeps their api_key and it keeps working for every staff call.
5. How is `ready_by` set for a booked order: how many days after the drop-off day (or after receiving), is it different for express orders, and are Sundays skipped when counting?
6. Nobody has said a member of staff can be removed, so a member of staff who has left keeps their api_key and can still record steps.
7. Should "today" and the day of each step follow the UTC date, or the shop's local date? Late-evening local time falls on the next UTC day, which changes which day a booking, step or cancellation counts on.
8. Nobody has said which days are closed besides Sundays, so a drop_off on 2026-12-25 (Christmas Day) is accepted.
9. If an order is received late, does its `ready_by` move with the receive day, or stay on the date first set?
10. Nobody has said a key can be replaced or revoked, so a lost customer api_key works for ever.
11. Are public holidays (for example 25 December and 1 January) closed days? If so, may customers book a drop-off on them, and may staff record a step on them?
12. Nobody has said a name is needed, so POST /staff with an empty name creates a member of staff with no name.
13. Besides Sunday, on which days is the shop closed (for example 25 and 26 December, 1 January, stock-takes)? Can a step ever be recorded on one of those days?
14. Nobody has said a booking line must have a quantity above 0, so a line with quantity -3 is accepted and takes the price of three pieces off the total.
15. When an order is marked `ready` after its `ready_by`, we give back 20% of its total. Is that refund given only once per order, and does it reduce the order's charged amount?
16. Nobody has said a customer needs a name, so a customer can be created with an empty name.
17. In the sales report, which date decides the month of an order: the drop-off day, the receive day, the ready day, or the collection day?
18. Nobody has said a phone is needed, so a customer created without a phone is stored with an empty phone, and a second customer without a phone is refused as a duplicate phone.
19. On the drop-off day itself, is there a cut-off time after which the shop no longer takes a booking for that day?
20. Nobody has said an order must have a line, so a booking with an empty lines list is accepted, with 0 pieces and a total of 0.
21. Is the 20% late refund worked out on the total as it stands after the counter recalculates it at receive, or on the total when the order was booked?
22. Nobody has said a customer needs a phone, so a customer can be created with an empty phone.
23. In the sales report, are cancelled orders counted in `orders` and `pieces`, given that a 50% cancellation keeps part of `charged_minor`?
24. Nobody has said what a phone may contain, so 0212-345 and 0212345 are two different customers.
25. How is `ready_by` set: by the customer, by the counter, or automatically from the booking date and the service? If automatically, how many days for an express order and how many for a normal one?
26. Nobody has said a service price must be above 0, so a service saved with price_minor -350 is accepted, and an order for it gives money back.
27. The first 30 days after the ready day are free. Is the ready day itself one of the free days, and does the first chargeable day come on day 31?
28. Nobody has said what characters a phone may contain besides spaces, so "06-1234" and "061234" are two different customers.
29. Does `revenue_minor` include storage fees and the 20% late-ready refunds, and does it include orders that are still open (booked, received or ready), or only collected ones?
30. Nobody has said a name or phone can be corrected, so a typo stays for good and no call changes it.
31. When `ready_by` counts days, do Sundays and closed days count? Is the `ready_by` day itself still on time?
32. Nobody has said service codes are matched exactly, so a service saved as "Shirt" and one saved as "shirt" are two separate services.
33. Do Sundays and any other closed days count as storage days, or are they skipped when counting the days?
34. Nobody has said two customers may not share a name, so two customers with the same name are created when their phones differ.
35. Does the 100-piece limit count the pieces as booked, or the pieces as they stand after receiving (which may be higher or lower)?
36. Nobody has said a lost api_key can be reissued, so a customer who loses it cannot get a new one.
37. For the 30 free days of storage, does the first free day start on the ready day or the day after? Do Sundays and closed days count as storage days, and are they charged?
38. Nobody has said a customer phone must have any form, so a customer can be created with an empty phone.
39. Is the 100 per day storage charge per order, or per piece in the order?
40. Nobody has said a member of staff needs a name, so a member of staff can be created with an empty name.
41. Can staff create an order for a walk-in customer who has no booking? If so, does that order count against the 100-piece limit for its day?
42. Nobody has said an Idempotency-Key is needed on a top-up, so a top-up sent without a key is recorded each time it is sent.
43. If a customer's balance cannot cover the storage fee at collection, should collection be refused, or should the balance go down to -2000 (if they have a collected order)?
44. Nobody has said a customer name is required, so a customer can be created with an empty name.
45. If the storage charge at collection cannot be paid from the balance, should the collection be refused, or should the customer go into the overdraft?
46. Nobody has said which member of staff recorded a top-up, so the service keeps no record of who made a top-up.
47. When staff create a customer with a phone already on file, should the request be refused or should the existing customer be returned?
48. Nobody has said how long an Idempotency-Key is remembered, so a top-up that reuses a key from a year ago returns the old answer and does nothing.
49. For a customer without a collected order, if a booking would take the balance below 0, should it be refused? Is the answer the same for a receive that raises the bill?
50. Nobody has said a staff name is required, so a member of staff can be created with an empty name.
51. How long do we keep clean clothes that are never collected? Is there a deadline after which they are disposed of or sold, and does the storage charge stop there?
52. Nobody has said a top-up must carry an Idempotency-Key, so a top-up sent without one is recorded every time it is sent.
53. Beyond spaces, do dashes, brackets, a leading "+", or a country prefix (for example +31 and 06) make two phone numbers the same customer?
54. Nobody has said how many top-ups a customer may have in a day, so a customer can be topped up any number of times.
55. At the counter, if the extra charge from a receive would take a customer past -2000, should the receive be refused, or accepted with the order left unpaid?
56. Nobody has said how a phone is written with a country code, so +44 7700 900123 and 07700 900123 are two different customers.
57. If a booked order is not received by its drop-off day, should it be cancelled automatically? If so, with what refund?
58. Nobody has said how long an Idempotency-Key is remembered, so a key blocks a repeat for ever.
59. Is the 10-piece bulk discount decided by the booked pieces or by the received pieces, and does it change if staff change the lines at receiving?
60. Nobody has said a top-up must record which member of staff took the cash, so the service keeps no record of who took it.
61. Which days may a receive be recorded for: only from the booking day to today, or also a day before the drop-off day, or a day in the future?
62. Nobody has said a customer's name or phone can be corrected after creation, so a wrong phone stays wrong, and no call can change it.
63. Which charges may use the overdraft down to -2000: only the storage charge at collection, or also booking and the price change at receive?
64. Nobody has said whether a refused top-up keeps its Idempotency-Key, so the same key sent again after the balance has dropped is refused again.
65. Is express available for every service and every drop-off day, or only for some services?
66. Nobody has said top-ups are limited to opening days, so a top-up can be recorded on a Sunday.
67. If staff change the quantity of a line that was booked, does that line keep its booked price? If the service's price changed between booking and receive, which price applies to the extra pieces?
68. Nobody has said a lost customer api_key can be replaced, so a customer who loses theirs has no way to get a new one.
69. A customer's first collected order is what makes them eligible for the -2000 limit. Can that same collection use the overdraft to pay its own storage charge?
70. Nobody has said that a repeated key with a different amount is a different request, so a repeat with the same key and a new amount is answered with the first answer and the new amount is ignored.
71. When checking the 50,000 balance limit for a top-up, is the 10% gift included in the amount compared with the limit?
72. Nobody has said a customer can get money back in cash, so no call pays out money and a balance can only be spent on orders.
73. Does the 100-piece capacity for a drop-off day count the pieces recorded at the counter, or only the pieces booked? If the counter takes more pieces than were booked, should later bookings have less room?
74. Nobody has said a member of staff can leave, so a dismissed member of staff keeps working with their api_key.
75. A line added at the counter takes the price of that moment. If staff type an earlier day for the receive, is "that moment" the time they record it, or the day they type?
76. Nobody has said a key used for a top-up cannot be used for an order, so an order sent with a key already used for a top-up returns the top-up's answer and books nothing.
77. For storage fees, is the ready day day 0, is day 30 free and day 31 the first charged day, and are Sundays and holidays counted as days?
78. Nobody has said a balance expires, so money left in a balance stays there forever.
79. Does the 10-piece discount look at the pieces after the receive, so that an order which falls below 10 pieces at the counter loses its discount?
80. Nobody has said an Idempotency-Key is required on a top-up, so a top-up sent without one is added every time it is sent.
81. Can a line be received with quantity 0 to remove it, and can the same service code appear twice in one order?
82. Nobody has said a service must be offered to be booked, so a customer can book a service that is not offered.
83. If a customer's balance cannot cover the storage fee at collection, should the collection be refused, or may the balance go down to the floor?
84. Nobody has said a price cannot be negative, so PUT /services with price_minor -500 is accepted.
85. Are the 10% discount and the 40% express surcharge each rounded once per order, or once per line?
86. Nobody has said what happens when a repeated Idempotency-Key comes with a different amount, so the service returns the first answer and ignores the new amount.
87. If a service is switched off (`offered: false`), can customers still book it, can staff still add it at the counter, and what happens to orders that already include it?
88. Nobody has said a price cannot be negative, so a service can be saved at a negative price_minor.
89. Does a customer qualify for the -2000 floor if their first collected order is the one being collected in the same call?
90. Nobody has said service codes are compared without regard to case, so "Shirt" and "shirt" are two different services.
91. May an order have zero lines, a line with quantity 0, or the same service on two lines? May a customer book, or staff receive, a service that is not offered at that moment?
92. Nobody has said a customer can take their balance back in cash, so no call pays a balance out, and the money stays on the account.
93. When staff receive more pieces than were booked, do the received pieces count toward the 100-piece limit for that day, so that later bookings see less room?
94. Nobody has said a service needs a name, so a service can be saved with an empty name.
95. What happens to a booked order that is never received after its drop-off day has passed: does it stay booked, get cancelled automatically, or get refunded? Does it still count toward the 100-piece limit?
96. Nobody has said a service that is not offered cannot be booked, so a customer can book a service that is not offered.
97. If a service is taken off the list while booked orders still use it, what should happen to those orders at the counter?
98. Nobody has said a balance expires, so a balance stays on the account for years, unused.
99. For an express order of 10 or more pieces, is the 40% charged on the price after the 10% discount?
100. Nobody has said service codes are not case-sensitive, so "Shirt" and "shirt" are two different services.
101. Is there a deadline after which ready clothes that are never collected are closed or disposed of, and is any fee charged beyond the 100 per day?
102. Nobody has said customers see only the services that are offered, so GET /services returns the services that are not offered to customers too.
103. Should customers see services that are not offered in `GET /services`?
104. Nobody has said the service must keep a history of balance changes, so a balance of 4300 is stored as one number, with no list of the top-ups, orders and gifts that made it.
105. Does the gift on a top-up count toward the 50000 balance limit? Does the 20000 back-office limit apply to the cash amount or to the cash plus the gift?
106. Nobody has said a customer sees only offered services, so GET /services for a customer lists the services that are not offered.
107. At receiving, may staff remove a line (quantity 0), or may the lines be empty?
108. Nobody has said which public holidays the shop is closed, so an order can be booked with drop_off 2026-12-25.
109. Besides spaces, what counts as the same phone number: dashes, brackets, a leading 0 instead of +44, and so on?
110. Nobody has said who recorded a top-up, so a top-up stores no member of staff.
111. Does the 10% gift apply to a top-up that only clears a negative balance?
112. Nobody has said a line quantity must be at least 1, so a line with quantity 0 is booked and adds no pieces.
113. At receiving, may staff add a service code that was not on the booking, and may they add a service that is no longer offered?
114. Nobody has said an order needs at least one piece, so an order with empty lines is booked with a total of 0.
115. If staff create a customer with a phone that already exists, should the counter get an error, or be shown the existing customer?
116. Nobody has said one customer may not take the whole day, so a single customer can book all 100 pieces of a drop_off day.
117. If the same `Idempotency-Key` comes back with a different amount or different lines, what should happen? For how long should keys be remembered?
118. Nobody has said a line quantity must be a whole number, so a line with quantity 1.5 is accepted and priced at 1.5 times the price of one piece.
119. At receiving, when a booked line's quantity goes up, is the extra piece priced at the booking price or at today's price?
120. Nobody has said a quantity cannot be negative, so a line with quantity -2 lowers the total of the order.
121. Are name and phone required for a new customer, or can a walk-in be created with no phone?
122. Nobody has said an order that is never brought in is closed, so a booked order whose drop_off passed months ago stays booked, with its total still taken from the balance.
123. If the first attempt with an `Idempotency-Key` was refused, for example over the 100-piece limit, should a repeat with the same key get the same refusal, or be tried again?
124. Nobody has said a line may not have a negative quantity, so a line with quantity -3 is accepted and lowers the total.
125. May a receive day be before the drop-off day (early arrival) or after today? Is there any limit on how far a step day may be from today?
126. Nobody has said the same service code cannot appear twice in one order, so two lines with the same code are both kept and priced.
127. When a top-up with its 10% gift would take the balance over 50000, is the gift counted in that balance? Is the 20000 limit for staff compared with the amount paid?
128. Nobody has said how ready_by is set, so every order has an empty ready_by, and the 20% for a late ready is never given back.
129. Besides spaces, should dashes, brackets, a leading `+` or country code, or a leading 0 make two phone numbers the same? What should staff get if they create a customer with a phone already in use?
130. Nobody has said an order must have a line, so an order with no lines is booked for a total of 0.
131. May the express flag be changed at receiving, if the customer changes their mind at the counter?
132. Nobody has said express is needed, so an order without express is booked as not express.
133. Is an Idempotency-Key remembered per caller only, or per caller and per endpoint? Does the same key on a top-up and on an order count as two different requests?
134. Nobody has said a step can be recorded for a day far from today, so a step recorded with a day years in the future is accepted.
135. Besides Sunday, which days are we closed? For example, public holidays such as 25 and 26 December and 1 January, or days we close for stock or repairs?
136. Nobody has said which days we are closed besides Sundays, so an order can be booked for a drop_off on 2026-12-25.
137. Does the rule that the member of staff who receives an order cannot mark it ready also apply to marking it collected? May one member of staff record every step?
138. Nobody has said a closing time applies on the drop_off day, so a booking for today is accepted at any hour.
139. If the same Idempotency-Key comes back with a different amount or different lines, should it be refused, or should the first answer be given again?
140. Nobody has said an order must be received on its drop_off day, so an order can be received on any day after its booking, including a day other than its drop_off.
141. Can a step day (receive, ready, collected) be earlier than the drop-off day, or later than today?
142. Nobody has said a closing hour for the day, so an order can be booked for today after the shop has closed.
143. For "before the drop_off day", is the date taken from the UTC day on which the cancel call is made?
144. Nobody has said how many open orders a customer may hold, so one customer can book orders up to the 100-piece limit on every day.
145. If a first request with a key was refused (for example because of a limit), should a retry with the same key after the cause is fixed get the refusal again, or go through?
146. Nobody has said the member of staff who marked an order ready may not collect it, so that same member of staff can collect it.
147. Can the same member of staff who marked an order `ready` also record it as `collected`?
148. Nobody has said how many orders a customer may book, so one customer can book orders that take all 100 pieces of a day.
149. If a booking has two lines with the same service code (two "shirt" lines), should they be merged, refused, or kept as separate lines?
150. Nobody has said a receive day cannot be before the drop_off day, so an order received on a day before its drop_off is accepted.
151. How long must an Idempotency-Key be remembered?
152. Nobody has said a cancellation by staff is a step, so a cancellation by staff leaves staff_id at the member of staff who recorded the last step, or null if there was none.
153. Should a customer's order list for a day leave out cancelled orders too, or show them?
154. Nobody has said whether the admin key may do what staff do, so the admin key is refused when it records a receipt of an order.
155. Is there a minimum or maximum quantity per line or per order, and may an order be booked with no lines at all?
156. Nobody has said a lost or damaged piece is paid for, so the service records no claim and no payment for it.
157. Does the "every fifth collected order" count start at zero for customers from the notebook, or should their earlier collected orders be counted?
158. Nobody has said receive lines must have a quantity above 0, so staff can record a received order with every line at 0, and the whole booked total is given back.
159. For the sales report, which date decides the month of an order: the drop-off day, the booking day, or the day it was collected?
160. Nobody has said who may mark an order collected, so the member of staff who received an order can mark it collected.
161. If the same Idempotency-Key is sent with a different body (for example another amount or other days), should the call be refused or should the first answer be returned?
162. Nobody has said the member of staff who received an order cannot mark it collected, so the same person can receive and collect it.
163. For the sales report, which date decides the month: the drop-off day, the booking day, or the collection day?
164. Nobody has said storage fees have a cap, so a coat collected 400 days after the day it became ready is charged 37000 at collection.
165. In the sales report, are cancelled orders counted in `orders` and `pieces`? Should the 50% kept on a late customer cancellation count in `revenue_minor`?
166. Nobody has said what happens to an order that is never collected, so it stays ready for ever and no storage charge is taken.
167. If the first call with an Idempotency-Key was refused (for example because the day was full), is the key used up, so that a retry with the same key gets the same refusal, or may it succeed later?
168. Nobody has said who may collect an order, so staff can mark it collected with no ticket and no check that the customer is present.
169. For the sales report, are cancelled orders counted? Are booked orders that are not yet collected counted?
170. Nobody has said a ready order must be collected within a set time, so a ready order is never released or disposed of and stays in the shop as ready indefinitely.
171. When a customer cancels after the drop-off day, is the 50% worked out on what they paid (`charged_minor`), or on the total?
172. Nobody has said storage charges stop at a limit, so an order collected 200 days after its ready day is charged 17000 for storage.
173. How long is an Idempotency-Key remembered?
174. Nobody has said the customer is told when an order is ready, so nothing is sent to the customer.
175. For the sales report, does revenue include storage fees and the 500 collection bonus, and does it include the 50% kept on a customer cancellation?
176. Nobody has said which month a report counts an order in, so an order booked in April for a drop_off in May counts in May.
177. When a customer asks staff at the counter to cancel an order, does the full refund apply, or does the 50% rule still apply after the drop-off day?
178. Nobody has said a receive may not have an empty list of lines, so receiving an order with no lines gives back its whole total.
179. Should a top-up or an order sent without an Idempotency-Key be refused, or accepted as a normal request?
180. Nobody has said when an order must be ready by, so ready_by is null on every order, no order is ever late, and the 20% is never given back.
181. On a customer cancellation after the drop-off day, is the 50% taken from the total or from the amount charged so far? Which date decides "that day": the real day of the cancellation, in UTC or in the shop's time?
182. Nobody has said whether the report leaves out cancelled orders, so a cancelled order adds one to orders and its kept share adds to revenue.
183. When a member of staff leaves, should their `api_key` stop working at once? If a customer loses their key, how do they get a new one?
184. Nobody has said which orders the report counts, so cancelled orders are counted as orders and their pieces are added to pieces.
185. If a customer loses their api_key, who may issue a new one, and how?
186. Nobody has said how long a ready order may stay in the shop, so an order that is never collected stays ready forever and its storage days keep counting.
187. Is an order late only when its ready step comes after the `ready_by` day? If it is late, is the 20% taken from the total or from what has been charged?
188. Nobody has said whether the report counts orders still booked, so an order still booked adds its total to revenue.
189. Can a member of staff or a customer be deactivated (for example someone who leaves), and what happens to their open orders and their key?
190. Nobody has said the report counts only collected orders, so a booked order adds its charged_minor to the revenue.
191. Should a customer's own order list leave out cancelled orders too, and in what order should it appear?
192. Nobody has said cancelling an order twice is an error, so cancelling an already cancelled order answers 200 and changes nothing.
193. Are our prices tax-inclusive (VAT included), and does any tax have to be shown on the order or the report?
194. Nobody has said a list call needs a day, so a staff member's GET /orders with no drop_off returns every order ever booked, with cancelled ones left out.
195. May the admin key list orders by day with `GET /orders`?
196. Nobody has said the drop_off parameter is required on the list, so GET /orders with no drop_off returns the orders of all days to staff.
197. May a service price be 0? Can a service be deleted, or can it only be marked as not offered?
198. Nobody has said drop_off is required on GET /orders, so a call without drop_off returns every order.
199. May the staff member who received an order also mark it collected? Or should the collecting member differ from the one who marked it ready?
200. Nobody has said the -2000 allowance must be repaid, so a customer with a collected order can stay at -2000 for ever.
201. Does a customer's `GET /orders` list show their cancelled orders too, and is the express-first order used there as well?
202. Nobody has said which day puts an order in a month, so the report counts an order in the month of its drop_off day.
203. Is there a point after which clothes that nobody has collected are no longer ours to keep (for example 90 days), and what happens to the money on such an order?
204. Nobody has said cancelled orders are left out of the report, so they count in orders and pieces.
205. What is "the order of booking" for the list: the time of the booking call? How are two orders booked at the same moment ordered?
206. Should express orders have their own capacity limit, or share the 100 pieces with normal orders?
207. If a second cancel or a second progress step is sent for the same order, should the caller get an error or the same answer as before?
208. When a staff member leaves, should their key stop working at once, and should their name still show on the orders they handled?
209. Is there any case where an order should be cancelled by the shop after it has been received, for example a damaged or lost garment?
