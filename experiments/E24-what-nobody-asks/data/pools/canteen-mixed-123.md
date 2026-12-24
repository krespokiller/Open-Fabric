1. When a family's third meal of a day is priced at half, does the count include meals that were later cancelled, and does a meal the office ordered for the family count toward it?
2. Nobody has said a length or character rule for names, so a family or cook can be created with an empty name or a name of 10,000 characters.
3. When a single meal is cancelled by the family or the office, is its full price returned to the family's balance?
4. A family created without `discount_percent` is stored with a discount of 0, so its meals are priced at full price.
5. When a family cancels an ordered meal, is there a deadline (for example before the day of the meal, or before the family's ordering cutoff), or can it cancel at any time until the meal is served?
6. Nobody has said a child's name cannot be empty, so a child registered with an empty name is stored and returned with that empty name.
7. When a family cancels a meal, does it get the full price_minor back to the balance straight away, and is the refund the same when the office cancels it?
8. Nobody has said a family can be deleted, deactivated or closed, so a family that leaves the school keeps its balance and can keep ordering.
9. The kitchen list shows each child's allergens: should the cook see the child's current allergens, or the ones they had when the meal was ordered? Allergens matter for safety, so which one should the kitchen rely on?
10. Nobody has said a family's discount can change, and there is no endpoint for it, so a family keeps the discount it was created with for as long as it exists.
11. When a family cancels a meal, is the full price refunded, or is part of it kept (for example after a deadline)?
12. Nobody has said which classes exist, so a child registered in class `""` is accepted.
13. Is there a deadline for a family to cancel an ordered meal (for example the same two-day rule as ordering), or can it cancel at any time, including for a day that has passed?
14. Nobody has said what discount a family gets when `discount_percent` is left out of `POST /accounts`, so it gets 0.
15. When a meal is still `ordered` after its day has passed (the child never collected it), should it stay charged, be refunded, or be cancelled automatically?
16. An account can be created with an empty name.
17. Does the office have a deadline for cancelling a family's meal, or can it cancel an unserved meal of a past day?
18. Nobody has said two children of one family cannot share a name, so a family can register two children with the same name, each using one of its six places.
19. A meal that was ordered but not collected by the end of its day: is it charged, does it stay ordered, or is it cancelled and refunded?
20. Nobody has said account names must be unique, so two families with the same name can both be created.
21. Until when can a family cancel its own meal, and until when can the office cancel a meal: until the start of the day, until the end of the day, or without limit?
22. Two accounts with the same name can be created.
23. Does the "third meal of the day" count include meals that were cancelled, meals the office ordered, and meals of all of the family's children? If a meal is cancelled, does the next one go back to full price?
24. Nobody has said a child can be removed, so a child registered by mistake stays on the family's account and keeps using one of its six places.
25. Can one child have more than one meal on the same day, and can the same dish be ordered twice for the same child on the same day?
26. Nobody has said a family's discount can be changed later, and no endpoint does it, so a family keeps the discount it got on creation.
27. When a meal is cancelled, does its portion go back to the dish so that it can be ordered again?
28. Nobody has said a family can be closed when it leaves the school, so its account and balance stay, and it can still order meals.
29. When a meal is cancelled, does its portion go back to the dish, so that `portions_left` goes up again?
30. Nobody has said what discount a family gets when `discount_percent` is left out, so the family is stored with a discount of 0.
31. For ordering, does "two days before the day of the meal, that day included" mean a family can order for day D up to the end of day D-2 (UTC)? Please confirm with an example.
32. Nobody has said an `api_key` can be replaced or revoked, so a leaked key works for ever.
33. May a cook replace a menu that is already published? If yes, what happens to meals already ordered from a dish that is removed, changed, or has fewer portions than were ordered?
34. A family's positive balance is never paid back when the family leaves, so the money stays on the account.
35. Should the kitchen list include cancelled meals (with status `cancelled`), or only meals still to be served?
36. Nobody has said a cook's account cannot have a discount, so a cook created with `discount_percent` 20 is returned with `discount_percent` null.
37. Do the allergen and vegetarian rules also apply when the office orders a meal?
38. Nobody has said a payment must be above zero, so a payment of -5000 is accepted and lowers the balance.
39. Can a published menu be set back to `draft` by a cook, and if so, what happens to meals already ordered from it?
40. A payment with `amount_minor` of 0 is recorded and answered with `201`.
41. Should a family's statement list cancelled meals, and how should they count in `spent_minor` (as zero, or as a separate refund)?
42. Nobody has said how a lost `api_key` is replaced, so a family that loses its key has no way to get a new one.
43. Does an allergy to "nuts" also block a dish containing "peanuts", or are they separate allergens?
44. Nobody has said a largest payment, so one payment of 1,000,000,000 cents is accepted.
45. Can a cancelled menu be written or published again for the same day?
46. A payment with a negative `amount_minor` is recorded and lowers the balance, and nothing stops it from going below -1000 cents.
47. When a cook rewrites a published menu that already has orders, may the cook change dishes, prices or portions? If so, what happens to meals already ordered from a dish that is removed or changed?
48. Nobody has said a key can be revoked, so a cook who leaves the school keeps a working key.
49. Should a dish marked vegetarian be refused if it contains fish, eggs or milk, or is the cook's vegetarian flag accepted as it is?
50. Nobody has said a payment can only go to a family, so a payment to a cook's id is accepted with `201` and the answer shows a `null` balance.
51. Should families see a cancelled menu as cancelled, or get `404` as they do for a draft?
52. Nobody has said a largest payment, so a payment of 10000000000 cents is accepted.
53. When a menu is rewritten and a dish keeps its name, should the dish keep its id, or is it a new dish?
54. Nobody has said a family account can be closed, so a family that has left the school keeps its balance and can still order.
55. Can a published menu be changed by a later write (dishes added, removed, renamed, repriced, or given more or fewer portions)? If a dish with existing orders is removed or changed, what happens to those meals?
56. Nobody has said an `Idempotency-Key` is required on a payment, so a payment sent without the header is recorded again on every send.
57. For the half price from the third meal, do cancelled meals count toward a family's meals for that day, and do meals ordered by the office count?
58. A payment sent to a cook's account is accepted and recorded, although cooks have no balance.
59. Can a published menu be turned back into a draft? If so, what happens to the meals already ordered from it?
60. Nobody has said a payment can go only to a family, so a payment sent to a cook's id is accepted and recorded.
61. Can a published menu be written back as a draft, and what happens to its existing orders when it is?
62. Nobody has said how long an `Idempotency-Key` is remembered, so a key is remembered for ever and an old key returns its old answer.
63. Can one child have more than one meal on the same day, and can that be the same dish twice?
64. A payment sent without an `Idempotency-Key` is recorded, and the same request sent again is recorded again.
65. Can a cancelled menu be written or published again for the same day? If so, can meals be ordered from it?
66. Nobody has said a payment must be above zero, so a payment of `-5000` is accepted and lowers the family's balance by 5000.
67. Can a cancelled menu be written or published again for the same day?
68. Nobody has said a child's name may be empty or any length.
69. Should an order placed by the office be refused when it would take the balance below -1000 cents, or does the floor apply only to families?
70. Nobody has said how long an `Idempotency-Key` is remembered, so it is remembered forever.
71. Can a draft menu be cancelled or deleted, and by whom?
72. Nobody has said a payment has an upper limit, so a payment of 100000000000 cents is accepted.
73. Can the office cancel a menu that is still a draft, or a day that has no menu at all?
74. Nobody has said a class must be one the school has, so a child can be registered in class "Zed".
75. Can the office record a negative payment (for example, to correct a mistake or hand money back), and is there a limit on the size of a payment?
76. A child can be registered with an empty name.
77. When a family asks for the menu of a day that was cancelled by the office, should it see the menu with status `cancelled`, or get `404` as for a draft?
78. Nobody has said a payment must carry an `Idempotency-Key`, so a payment sent without one is counted every time it is sent.
79. When a menu is rewritten, must its dishes keep their ids, or may they change?
80. Nobody has said a child who has left the school can be taken off the family, so that child stays registered, still counts toward the 6 children, and can still be ordered for.
81. Can the office change a family's discount after the account is created? If yes, does the new discount apply only to meals ordered afterwards?
82. A child can be registered with any text as `class`, including an empty string.
83. Does a child allergic to nuts also refuse dishes with peanuts, and does a child allergic to peanuts also refuse dishes with nuts?
84. Nobody has said how long an `Idempotency-Key` is remembered, so a key is kept forever and a later request with it gets the first answer again.
85. When an order is cancelled, does its portion go back to the dish so that portions_left rises again?
86. Nobody has said an allergen list may not repeat a word, so `["milk", "milk"]` is stored as given.
87. Does a child allergic to `nuts` also have to avoid dishes marked `peanuts`, and the other way round, or are the two checked separately?
88. A child can be registered with the same name and class as another child of the same family, and both count toward the 6 children.
89. Can one child order more than one dish for the same day, or the same dish twice? If so, is there a limit per child per day?
90. Nobody has said a dish price must be above zero, so a dish with `price_minor` 0 can be ordered for free.
91. When two cooks write the same day's menu at about the same time, should the last write win, or should the second be refused?
92. Nobody has said a family may not remove an allergen of its child without a check, so a family can delete a child's milk allergy alone.
93. Should a dish be refused when it is marked vegetarian but lists `fish`, or does the vegetarian flag stand on its own?
94. A child's `allergens` list can repeat a word, such as `["milk", "milk"]`, and it is stored as sent.
95. When the office orders a meal for a child, does the family's discount apply, and does that order count toward the family's "third meal" rule?
96. Nobody has said a dish price cannot be negative, so ordering a dish with `price_minor` -450 adds 450 cents to the family's balance.
97. Can today's menu still be written, published or changed during today, or does it close at the start of the day?
98. Nobody has said a child can be changed from vegetarian to not vegetarian at any time, so a family can do it on the day of the meal.
99. Should cancelled meals appear in the kitchen list (with status `cancelled`), or be left out?
100. A child with the allergen `nuts` can order a dish with the allergen `peanuts`, because nobody has said that `nuts` covers `peanuts`.
101. If an order is refused (for example because portions ran out, or the balance would go below -1000) and the same `Idempotency-Key` is sent again later, should the retry be tried again, or should the refusal be repeated?
102. Nobody has said a dish must have at least one portion, so a dish with `portions` 0 is published and can never be ordered.
103. What are the limits for a dish: may it have 0 portions, and may its price be 0?
104. Nobody has said a dish's allergens must come from the allergen list, so a dish listing `sesame` is accepted and no child is refused for it.
105. Should a cancelled meal appear in the family's statement `meals` list, or only be reflected in the totals?
106. A dish marked `vegetarian: true` with the allergen `fish` is accepted, and a vegetarian child can order it.
107. How long must an `Idempotency-Key` be remembered?
108. Nobody has said portions cannot be negative, so a dish with `portions` -5 is accepted.
109. Must dish names be unique within one menu?
110. Nobody has said a dish's `price_minor` must be above zero, so a dish priced -450 is accepted and ordering it adds 450 to the balance.
111. In what order should the kitchen list show the meals: by time of order, by class, by child name, or another way?
112. A dish can be written with a `price_minor` of 0, and it can be ordered for nothing.
113. Can a payment be zero or negative? How should the office correct a payment that was entered by mistake?
114. Nobody has said a dish name cannot be empty, so a dish with name `""` is published.
115. May the office record a negative payment (a correction or money given back), and is a payment of 0 allowed?
116. Nobody has said a dish's `portions` must be above zero, so a dish with 0 portions is accepted and can never be ordered.
117. How long after a payment or an order should a repeated `Idempotency-Key` still count as a repeat, and may one key be reused across a payment and an order?
118. A dish can be written with a negative `price_minor`, and ordering it adds money to the family's balance.
119. Can a payment be recorded on a cook account? If not, what should happen?
120. Nobody has said a dish must name its allergens, so a dish with `allergens` `[]` is treated as free of allergens.
121. Can a payment be recorded for a cook account, or only for family accounts?
122. Nobody has said a dish name may not repeat on the same menu, so two dishes named "Soup" are accepted.
123. If a payment or an order arrives with no `Idempotency-Key`, should it be refused or handled as a new request?
124. A dish can be written with `portions` of 0, and it can never be ordered.
125. Can the office change a family's discount after the account is created? If so, does the new discount apply to meals not yet ordered?
126. Nobody has said two dishes in one menu cannot share a name, so a menu with two dishes called "Pasta" is saved as given.
127. Is an Idempotency-Key tied only to the caller, or also to the endpoint? If an order with a key is refused (for example because the balance would go too low), should a retry with the same key get the same refusal, or may it succeed later?
128. Nobody has said how far ahead a menu can be published, so a menu can be published for a day in 2040.
129. If the first request with a key was refused (for example, because no portions were left), should a repeat with the same key get the same refusal, or be tried again?
130. A dish can be written with any number of `portions`, with no largest value.
131. Can a child be removed from a family? If so, does removing it free one of the 6 places, and what happens to its meals already ordered?
132. Nobody has said a published menu cannot be overwritten, so a draft written over a published day removes its dishes from ordering.
133. Can the office register children, or change them, on behalf of a family, or only the family itself?
134. Nobody has said a published menu cannot be written again, so a cook can change its dishes after families have ordered from them.
135. Can a child move from one family to another (for example, after a separation), and if so, what happens to the meals already ordered?
136. A dish can be written with an empty name.
137. When a family leaves the school, what happens to a positive balance, and should the account be closed?
138. Nobody has said what happens to meals whose dish is dropped from a rewritten menu, so they stay `ordered` and still appear in the kitchen list.
139. Can a child be removed or moved to another family? If a child is removed, does its place among the six children free up?
140. Nobody has said what happens to meals ordered from a dish that a cook leaves out of a rewritten menu, so those meals stay `ordered` for a dish that is no longer on the menu.
141. Can a child ever be removed from a family (for example, when leaving the school), and what happens to their past meals?
142. Two dishes with the same name can be written in one menu.
143. If a family or cook loses its `api_key`, how is it replaced, and should the old key stop working at once?
144. Nobody has said a cancelled menu cannot be written again, so a cook can publish a cancelled day and open it for orders again.
145. Is "class" free text, or is there a fixed list of classes the school uses?
146. Nobody has said a cook cannot set `portions` below the number already ordered, so a dish with 50 orders can be set to 2 portions and `portions_left` becomes -48.
147. Is `class` any text, or must it be one of the school's fixed classes?
148. A menu can be written for a day years ahead, such as 2099-12-31, since nobody has said how far ahead a menu may be written.
149. What is the smallest allowed number of portions and the smallest allowed price for a dish? Can a dish be free?
150. Nobody has said a draft menu cannot be cancelled, so cancelling a draft returns it with status `cancelled`.
151. Can a family's discount_percent be changed after its account is created? If so, who can change it, and should it apply to meals not yet ordered?
152. Nobody has said what the cancel endpoint does with a draft, so a draft menu cancelled by the office becomes `cancelled`.
153. Should the office also be allowed to register or change children, or write and publish menus, or are only families and cooks allowed to do so?
154. A menu for tomorrow can be published at 23:59 UTC today, and the office can order meals for it at once.
155. Is the class of a child any text, or is there a fixed list of classes?
156. Nobody has said what families see of a cancelled menu, so they see it with status `cancelled`.
157. What happens to a family's balance, positive or negative, when the family leaves the school? Is closing an account needed?
158. Nobody has said whether a cancelled menu can be cancelled again, so the second call answers `200` and changes nothing.
159. If a family or cook loses its `api_key`, who issues a new one, and should the old key stop working at once?
160. A `PUT` on a published menu that already has meals ordered replaces all its dishes, and the existing meals stay as they are.
161. If a meal was served to the wrong child, can the office correct it, or is serving always final?
162. Nobody has said how far ahead a menu can be written, so a menu for 2099-01-01 is accepted.
163. If a family or cook loses its api_key, who issues a new one, and should the old key stop working at once?
164. Nobody has said a family can order the same dish twice for the same child on the same day, so the second order is accepted at full price.
165. If a family account is created without `discount_percent`, should it get 0%, or should the request be refused?
166. A published menu can be written again as `draft` with `PUT`, and families then get `404` for it, while meals already ordered stay `ordered`.
167. Should families be told when their meals are cancelled because the school closes, and how?
168. Nobody has said a meal cancelled one by one gives its price back, so the family's balance stays reduced.
169. Should the -1000 cent balance limit also apply to meals the office orders?
170. Nobody has said whether cancelled meals count toward the third meal of a family on a day, so they count, and a third order is half price even when two earlier meals were cancelled.
171. Can a dish have zero portions (sold out from the start), or a price of 0 cents?
172. A cancelled menu can be written again with `PUT` and published, and its meals that were cancelled stay `cancelled`.
173. Can a menu be published after the families' ordering cutoff for that day? If so, can families still order from it?
174. Nobody has said a meal cancelled one by one gives its portion back, so the dish stays one portion shorter.
175. Does the statement's `meals` list include cancelled meals, and how should spent_minor treat a meal ordered in one month and cancelled in another (is the refund counted in the month of the meal's day)?
176. Nobody has said a cancelled meal gives its portion back to the dish, so the portion stays taken and the dish can run out.
177. Is there a limit on how far ahead a menu can be written, for example not more than a year?
178. A `POST /menus/{day}/cancel` on a `draft` menu changes it to `cancelled`.
179. Does the kitchen list include cancelled meals, or only ordered and served ones?
180. Nobody has said a closed day gives its portions back, so the portions of the cancelled meals stay taken.
181. In what order should the kitchen list appear, beyond what the brief says (for example by class, or by child name)?
182. Nobody has said a meal cancelled by a family is refunded, so the family pays for a meal it cancelled.
183. A family that asks for the menu of a cancelled day gets the menu with status `cancelled`, not `404`.
184. Nobody has said a family can cancel a meal of a past day, so a family can cancel an `ordered` meal from last week and it becomes `cancelled`.
185. Nobody has said a cutoff for cancelling a meal, so a family can cancel a meal for a day that has already passed and get its price back.
186. A meal cancelled by a family or by the office is not refunded, so its price stays deducted from the balance.
187. Nobody has said a child can have only one meal per day, so the same child can have two different meals ordered on one day, each charged.
188. Nobody has said the kitchen list leaves out cancelled meals, so a cancelled meal still appears on the list with status `cancelled`.
189. A cancelled meal does not give its portion back, so the dish's `portions_left` stays lower.
190. Nobody has said a child can have only one order per dish per day, so the same child can order the same dish twice on one day.
191. Nobody has said an order for the kitchen list, so the meals come in whatever order the database returns them.
192. A cancelled meal still counts as one of the family's meals for that day when the third meal's half price is decided.
193. Nobody has said a child's allergen list cannot repeat a word, so `["milk", "milk"]` is stored as given.
194. Nobody has said what the office gets when it cancels a day that has no menu, so the call answers `404` and nothing else happens.
195. A child can be ordered the same dish twice on the same day.
196. Nobody has said which order the kitchen list follows, so its meals come back in the order they were stored.
197. Nobody has said families are told when their meals are cancelled by a closed day, so the service sends no message and families learn only when they look.
198. A family can cancel a meal for a day that has already passed, if the meal was not served.
199. Nobody has said whether cancelled meals appear in the kitchen list, so they appear there with status `cancelled`.
200. The kitchen list includes cancelled meals with status `cancelled`, because nobody has said to leave them out.
201. Nobody has said whether cancelled meals appear in a statement, so they appear there with status `cancelled`.
202. The kitchen list comes in no particular order, in whatever order the database returns the meals.
203. Nobody has said a statement can be asked for a future month, so `month=2040-01` returns an empty `meals` list and zero sums.
204. No family is told that a day is closed or that one of its meals was cancelled, because nobody has said families are told.
205. Nobody has said a meal can be served for a child whose family has a negative balance, so the meal is served and the balance stays below zero.
206. Nobody has said how a lost or leaked `api_key` is replaced, so the old key keeps working for good.
207. Nobody has said a family can see a menu after its day has passed, so families can still see yesterday's menu.
