1. Can someone buy seats at the counter without a customer account, paying cash on the spot, or must every buyer have an account with a balance loaded first?
2. Nobody has said a name must not be blank, so a usher or customer is created with an empty name.
3. A friend can order 4 seats, pay, and then order 4 more for the same performance, and both orders are at the 10% discount because each is 4 seats or fewer. Is that intended, or should the full-price rule for orders of more than 4 seats and the discount apply across all of a customer's orders for one performance?
4. Nobody has said names must be unique, so a customer created with a name already in use is created with its own id and key.
5. Do you sell seats at the box office to people with no customer account, paying cash on the day? If yes, how should those sales be recorded and counted, since every order is currently made by a customer account?
6. Nobody has said that performances may not overlap, so a second performance with the same starts_at as an existing one is accepted.
7. Can a customer take the unspent balance back in cash, and does the balance ever expire?
8. Nobody has said names must be unique, so two customers with the same name are both created, each with its own id and key.
9. Should the back office be able to cancel or refund a single order outside the rules in the brief (for example for a mistake, illness, or a lost ticket), and if so, how much goes back and to whose balance?
10. Nobody has said which roles exist, so a person created with role "manager" is stored with that role and given a key.
11. Are any seats kept back and never sold (for example for the company, sponsors, or wheelchair places)? If so, which seats, and can a seat be blocked after a performance is created?
12. Nobody has said that on_sale_at must come before starts_at, so a performance whose on_sale_at is after its starts_at is accepted and nobody can ever order a seat for it.
13. Can the back office cancel one paid order by hand (for example after a complaint or a chargeback), and if so, how much is refunded and to where?
14. Nobody has said the friend flag is required for a customer, so a customer created without "friend" is stored as not a friend.
15. May ushers admit ticket holders before the performance starts, and if so, from what time (for example, when the doors open)?
16. Nobody has said how an usher leaves, so an usher's key keeps working until the service is stopped.
17. When we give money back to a customer, it goes to their balance. Is that counted as "given back" in the sales report, and can a customer ever take their balance out as cash? If they can, how should that be recorded?
18. Nobody has said how far ahead a performance may be created, so a performance starting in 2090 is accepted.
19. If some tickets of a paid order were already scanned in, can the customer still cancel that order, and for what refund?
20. Nobody has said a top-up must be more than zero, so a top-up of 0 is accepted, and a top-up of -5000 takes 5000 cents off the balance.
21. Can a customer cancel a held order after the performance has started? The brief stops ordering and paying after the start but says nothing about cancelling a held order at that point.
22. Nobody has said a top-up must be more than 0, so a top-up of 0 is accepted and changes nothing.
23. Does the cash a customer brings in as a top-up count as income in the sales report? If yes, in which month, since a top-up has no performance date?
24. Nobody has said a performance needs a row, so a performance with an empty rows list is accepted and has no seats.
25. Can the back office hold seats back from sale (house seats, wheelchair spaces, sponsors) and release them later? If so, do they count as free in seats_free and for the rule about lone seats?
26. Nobody has said a top-up may not go to an usher's id, so the amount is accepted and kept against the usher, who has no balance.
27. Should tickets of a paid order that was later cancelled (by the customer, or because the performance was cancelled) count in tickets_sold, or only orders that are still paid?
28. Nobody has said a top-up must be positive, so a top-up of -5000 is accepted and takes money off the customer's balance, even below zero.
29. Does an unused balance ever expire, or is it kept until the customer spends it?
30. Nobody has said a row price must be above zero, so seats in a row with price_minor 0 are sold for nothing.
31. Can the back office issue free or complimentary tickets, and if so, do they count in tickets_sold and in income?
32. Nobody has said a top-up needs an Idempotency-Key, so a top-up sent without the header is added every time it is sent.
33. After a paid order is cancelled, should its tickets still be listed on the order, or should the tickets list go back to empty?
34. Nobody has said a top-up needs an Idempotency-Key, so a top-up sent without one adds its amount on every call.
35. In the sales report, does a paid order that was later cancelled still count in tickets sold? Does it count in income at its net amount, which is zero when the whole total was given back?
36. Nobody has said a row price must be above zero, so seats in a row with price_minor -100 make an order with a negative total, and paying it adds money to the customer's balance.
37. Should a paid order that was later cancelled still count in tickets_sold and tickets_used for the report, and should its refund reduce income?
38. Nobody has said how long an Idempotency-Key is remembered, so a top-up or order sent with an old key still returns the first result months later.
39. Should ushers see the ticket codes and order details of any customer when they open an order, or only whether a ticket is valid at the door?
40. Nobody has said a top-up goes only to customers, so a top-up sent for the id of an usher is accepted and adds money to a balance the usher never sees.
41. Should a customer be able to cancel some seats of a paid order, or swap seats, instead of only the whole order?
42. Nobody has said row names must be one letter, so rows "A" (12 seats) and "A1" (2 seats) in one performance are accepted, and the seats A11 and A12 exist twice.
43. Should the sales report count cash top-ups as income, or only the money paid for tickets minus refunds?
44. Nobody has said an order needs an Idempotency-Key, so an order sent without one is created every time it is sent.
45. May a ticket that has already been used be scanned again (for example, a guest who steps out and comes back), or is each ticket admitted only once?
46. Nobody has said how often or how much a customer may top up in a day, so a customer can bring cash ten times in one hour, each time adding money until the 100000 cap is reached.
47. Should the back office be able to cancel one order (held or paid) for a customer, for example after a complaint or a mistake? If yes, how much should be given back?
48. Nobody has said a title must be filled in, so a performance with an empty title is accepted.
49. From what time can ushers start scanning tickets: any time after the sale opens, or only from a set time before the start?
50. Nobody has said a performance title must not be blank, so a performance with an empty title is created.
51. When a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should the part up to 100000 cents be accepted?
52. Nobody has said money on a balance expires, so a balance stays for ever and the service has no way to pay it back in cash.
53. Can a performance be cancelled after it has started? If yes, should its paid orders get the full total back, and should tickets already used still count as used in the report?
54. Nobody has said how a wrong title, time or price is fixed, and there is no call to change a performance, so a wrong one stays on sale until it is cancelled.
55. Is the door closed at exactly 20 minutes after the start, so that a ticket scanned at that exact minute is refused?
56. Nobody has said two performances may not start at the same time or close together on the one stage, so both are created and both can be sold.
57. Can a top-up be zero or negative (for example, to correct a mistake), and if so, what limits apply?
58. Nobody has said two performances cannot start at the same time, so two performances with the same starts_at are both created and both sell seats.
59. After a performance is cancelled, should it stay in the performance list and seat plan? What should its seats show as, and what should seats_free be?
60. Nobody has said past performances leave the list, so GET /performances keeps returning every performance ever created.
61. If a ticket is scanned a second time, should it be refused, or accepted for a special case such as a lost or re-admitted guest?
62. Nobody has said on_sale_at must come before starts_at, so a performance whose sales open after it has started is created, and nobody can ever order for it.
63. How are API keys for ushers and customers replaced if one is lost or leaked, or when an usher leaves, and should the old key stop working at once?
64. Nobody has said on_sale_at must come before starts_at, so a performance with on_sale_at after its starts_at is created and nobody can order seats for it.
65. Should customers see a performance in the list and seat plan before its on_sale_at, or only once sales open (friends from 48 hours before)?
66. Nobody has said the seat plan is hidden before on_sale_at, so every seat shows as free to anyone with a key before sales open.
67. Should a ticket for one performance be refused if it is scanned at the door of a different performance?
68. Nobody has said a row must have at least one seat, so a row with 0 seats is created and adds no seats.
69. Are there seats that must never be sold through the service (for example wheelchair spaces, companion seats, or technical positions), and if so, how should they be marked?
70. Nobody has said on_sale_at cannot be in the past, so a performance with an on_sale_at a year ago is open to customers at once.
71. Can on_sale_at be later than starts_at, or earlier than the moment the performance is created? What should happen then?
72. Nobody has said what a cancelled performance shows for its seats, so all its seats still show as free and seats_free counts every one of them.
73. Can any usher scan at any performance, or only at the performances they are assigned to?
74. Nobody has said a seat price must be above zero, so a row priced at -500 makes an order with a negative total, which adds money to the customer's balance when paid.
75. May a performance's title, times, rows, or prices be changed after it is created, and if so, what happens to seats and orders already sold?
76. Nobody has said how far ahead a performance must be created, so one created a minute before its start is accepted.
77. What is allowed in a row: may a row name have more than one letter, may a row have no seats, may a price be 0, and is there a maximum number of rows or seats?
78. Nobody has said a performance cannot be cancelled after it has started, so cancelling a performance that has already been played refunds each of its paid orders in full.
79. When a lost key or a leaving staff member needs access removed, who does this and how quickly must it take effect?
80. Nobody has said a row name must be one letter, so a row called "AA" or "7" is created, and its seats are named "AA1" or "71".
81. May a performance be cancelled after it has started, and if so, should customers with paid orders get their whole total back?
82. Nobody has said a title is required, so a performance with an empty title is created.
83. After a performance is created, may its title, starts_at, on_sale_at, prices or rows be changed, for example when a show moves? Or must it be cancelled and entered again?
84. Nobody has said a person's name must be filled in, so a person created with an empty name is accepted.
85. Can a performance be cancelled after it has started, and if so, does that change anything for the refunds?
86. Nobody has said there is a limit on seats in a row or in the whole house, so a row of 1000 seats is created.
87. In a row with an aisle, are the seats on either side of the aisle "right beside" each other for the rule that no free seat may be left alone?
88. Nobody has said a performance needs at least one row, so a performance with an empty rows list is created with no seats and seats_free 0.
89. Is there any aisle or gap inside a row, so that two seats with neighbouring numbers (such as A6 and A7) are not next to each other for the rule about lone seats?
90. Nobody has said what a customer without a friend field is, so a customer created without one is accepted and gets no discount.
91. Can a cancelled performance be reinstated?
92. Nobody has said a performance needs at least one row, so a performance with an empty rows list is created with no seats.
93. Should the rule that no free seat may be left alone also be checked when a held order is cancelled or expires and frees seats, or does it only apply when an order is made?
94. Nobody has said a row has a maximum number of seats, so a row with 500 seats is created as A1 to A500.
95. For the rule about lone seats, should "already alone" be checked against the seats as they are now, with sold and held seats counted as taken?
96. Nobody has said how a friend stops being a friend, and there is no call to change it, so a friend keeps the 10% discount forever.
97. After sales open, may the back office change a performance's title, time, rows or prices? If yes, what happens to orders already made?
98. Nobody has said a performance cannot be cancelled after it has started, so the back office can cancel a performance that is already playing, and each of its paid orders gets the whole total back.
99. Can a customer's friend status be changed or removed after the customer is created, and if so, do their held and paid orders keep the discount they were given?
100. Nobody has said a price cannot be 0, so an order for seats priced at 0 costs 0 and is paid with a balance of 0.
101. Are there any other reduced prices besides friends (for example students or children)? If so, what are they, and can they be combined with the friend discount?
102. Nobody has said how a lost api_key is replaced, so a customer who loses it cannot place orders again.
103. Does the performance list include cancelled performances and performances that have already started or finished?
104. Nobody has said which performances the list hides, so the list still includes cancelled performances and performances that have already been played.
105. Can a customer be created as a non-friend, and if so, how is that chosen when the customer is created?
106. Nobody has said a price cannot be negative, so an order for seats with a negative price is accepted and its payment adds money to the balance.
107. Can a person's friend status be changed after they are created, or removed when someone stops being a friend?
108. Nobody has said how an usher who leaves is stopped, so that usher's api_key keeps letting people in.
109. Should seats_free count only seats that are free, not held ones, and should it show 0 for a cancelled performance?
110. Nobody has said a seat must exist on the plan, so an order for seat "Z9" is accepted, and that seat is priced at 0 cents.
111. Should the back office be able to sell seats directly for a customer at the counter, or must every buyer have a customer account and a balance first?
112. Nobody has said a performance cannot be cancelled after it has started, so cancelling a show that is under way refunds every paid order in full, including people who have already come in.
113. If an order is sent again with the same Idempotency-Key but different seats or a different performance, should it be refused, or should the first order be returned?
114. Nobody has said a top-up must be above zero, so a top-up of -5000 takes money off a balance and can take it below zero.
115. Must on_sale_at be before starts_at? Can on_sale_at be a time already in the past, so that sales are open at once?
116. Nobody has said seat names must match exactly, so "a1" is treated as a different seat from "A1", and "a1" can be held while "A1" is already sold.
117. Can a customer take money out of their balance as cash, and what happens to a balance that is never used?
118. Nobody has said who may see a performance in the list, so a customer sees performances that are not yet on sale and cancelled ones.
119. If the same key comes back after that order was cancelled or expired, should the same order still be returned?
120. Nobody has said a top-up needs an Idempotency-Key, so a top-up sent without one adds its money every time it is sent.
121. What names may a row have: only single letters, or any text? Are row names case-sensitive? How should seats be named when a row name is longer than one letter, so that a row "A" seat 11 cannot be confused with a row "A1" seat 1?
122. Nobody has said a customer must have money to hold seats, so a customer with a balance of 0 can hold seats and sees the total.
123. If a repeated order call carries the same Idempotency-Key but different seats, should the service return the first order anyway, or refuse the call?
124. Nobody has said the list has a size, so GET /performances returns every performance ever created, past ones too, in one answer.
125. If a top-up is sent again with the same key but a different amount, should it be refused, or should the first top-up be returned?
126. Nobody has said the paying customer must be the customer of the order, so one customer can pay another customer's held order from that other customer's balance.
127. How many rows and seats per row are allowed at most, and may a seat price be zero?
128. Nobody has said a paid order cannot be paid again, so paying a paid order a second time takes its total from the balance again.
129. If the first order behind a repeated Idempotency-Key has since expired or been cancelled, should the repeat return that order in its current status?
130. Nobody has said a customer may not hold the same seats again after an order expires or is cancelled, so a customer can hold 8 seats, let them expire, and hold them again without limit.
131. Can a top-up be zero or negative (for example, to correct a mistake), and is there a maximum amount for one top-up?
132. Nobody has said a customer may cancel only their own orders, so one customer can cancel another customer's paid order and the refund goes to that other customer's balance.
133. Are there aisles or gaps in any row that should stop a free seat from counting as "right beside" another?
134. Nobody has said a held order may be cancelled only before the start, so a customer can cancel a held order after the performance has started.
135. How long must an Idempotency-Key be remembered, for orders and for top-ups?
136. Nobody has said there is a limit on seats across performances, so a customer can have 8 paid seats for each of any number of performances.
137. If a top-up would take a balance over 100000 cents, should the whole top-up be refused, or should only the part up to 100000 be added?
138. Nobody has said ushers may not see ticket codes, so any usher can read every code of every paid order through GET /orders/{id}.
139. If a customer is created without the friend flag, is the customer a normal customer? Can friend status be given or taken away later, and if so, does that change orders already held?
140. Nobody has said an usher may not see ticket codes, so any usher who reads an order can read every code in it.
141. Must on_sale_at come before starts_at, and may on_sale_at already be in the past when the performance is created?
142. Nobody has said an Idempotency-Key expires, so a retry with an old key returns that order even when it is now cancelled or expired.
143. At exactly held_until, can the customer still pay, or is the order already expired at that moment?
144. Nobody has said when tickets may first be used, so a ticket is accepted at the door at any time before the start, days ahead.
145. Is the friends' early window exactly 48 hours before on_sale_at, including that exact moment?
146. Nobody has said a ticket is used only once, so a second scan of the same code at the door succeeds again and its entry time is replaced.
147. Should GET /performances keep listing performances that have already started or ended, or only those that have not started yet?
148. Nobody has said a paid order cannot be paid again, so a second pay call takes the total from the balance again.
149. At exactly the start time, has the performance started, so that no more orders or payments are taken?
150. Nobody has said a ticket must belong to the performance named in the entry call, so a ticket for one performance is accepted at the door of another.
151. If a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should only the part up to 100000 be added?
152. Nobody has said a ticket cannot be scanned before the performance starts, so tickets are accepted at the door at any time before the start, even days before.
153. If a customer pays at exactly held_until, is the payment accepted, or is the order already expired?
154. Nobody has said seats from a cancelled paid order cannot be resold at once, so the seats of an order cancelled 25 hours before the show go to the next customer straight away.
155. Should ushers be able to let tickets in at any time before the start, or only from a set time before it (for example, when doors open)?
156. Nobody has said a ticket can be used only once, so a ticket that is already used is accepted again and its entered_at becomes the new time.
157. Can a top-up be zero or negative? Can the back office take money off a customer's balance to correct a mistake, and if so, is there a limit?
158. Nobody has said a code must belong to the performance being entered, so a ticket code for another performance is accepted at this door.
159. Is the friend window exactly 48 hours, and may a friend order at exactly 48 hours before on_sale_at?
160. Nobody has said a ticket cannot be scanned again once used, so the same code is accepted again at the door with a new entered_at.
161. Are late arrivals (after 20 minutes) ever let in, for example by a manager's override? If yes, who may approve it?
162. Nobody has said the entry record must name the usher, so an entry keeps no record of which usher let the person in.
163. If a second order arrives with the same Idempotency-Key but different seats, should the first order be returned anyway, or refused?
164. Nobody has said an usher's key is removed when the usher leaves, so the key keeps working.
165. Can a row have a price of 0, and must a performance have at least one row?
166. Nobody has said a ticket must belong to the performance at the door, so an usher at performance 3 accepts a code for performance 7 and marks it used.
167. Should an usher be able to undo an entry made by mistake? If yes, who may do it?
168. Nobody has said how many holds a customer may let expire, so a customer can hold seats again and again, ten minutes at a time, and keep them from others.
169. If an order or top-up is refused (seats taken, not enough balance, cap reached), and the app retries with the same Idempotency-Key, should the retry be refused again or allowed to succeed?
170. Nobody has said a customer's key can be replaced, so a customer who loses or shares a key cannot get a new one, and the old key keeps working.
171. Should ushers be able to check tickets for any performance, or only for the performance at their door?
172. Nobody has said how early entry opens, so a ticket is accepted at the door at any time before the start, even months before.
173. For how long must an Idempotency-Key be remembered: minutes, a day, or forever?
174. Nobody has said a customer must have a balance to hold seats, so a customer with a balance of 0 can hold seats for any performance on sale.
175. Should ushers see the full order of any customer (seats, total, status), or only what is needed to let a person in?
176. Nobody has said the report needs a month, so a report call without one covers all months together.
177. Should the tickets of a cancelled order still be shown on that order, or be removed, since they will be refused at the door?
178. Nobody has said ushers may not see ticket codes, so an usher who reads an order can enter its tickets themselves.
179. Nobody has said what happens to tickets_sold when a paid order is cancelled, so the cancelled order drops out of tickets_sold, while its money stays in income_minor minus what was given back.
180. Nobody has said the tickets of a cancelled order are hidden, so GET /orders/{id} keeps listing their codes after the order is cancelled.
181. Nobody has said an order must be in one row, so seats A1 and B7 can be held together in one order.
182. Nobody has said how many customers may be friends, so an admin can make every customer a friend with no check.
183. Nobody has said a used ticket blocks cancelling its order, so a customer who was let in can cancel the paid order and get the refund if at least 24 hours are left.
184. Nobody has said an expired order's Idempotency-Key stops working, so a repeat call with that key after expiry returns the expired order and makes no new order.
