1. Does a dish containing "nuts" block a child allergic to "peanuts", and does a dish containing "peanuts" block a child allergic to "nuts", or are they separate allergens?
2. Nobody has said a name must be filled in, so a family or cook can be created with an empty name.
3. When the kitchen list shows a child's allergens, should it show the allergens the child has now, or the ones the child had when the meal was ordered?
4. Nobody has said a family name must be unique, so two families can be created with the same name.
5. Can a family cancel one of its own children's meals, and until when: the same two-day cutoff as ordering, up to the day of the meal, or at any time?
6. Nobody has said a family's name or a child's name may not be empty, so an empty name is stored and returned as it is.
7. If a child's allergens or vegetarian flag change after a meal is ordered, and the old meal now conflicts with the child, should that meal stay as it is, be cancelled, or be flagged to the office and kitchen?
8. Nobody has said whether a family's discount is required, so a family created without discount_percent pays full price.
9. If a family adds an allergen to a child after a meal with a dish containing it is ordered, should we keep the meal and warn the kitchen, cancel the meal with a refund, or leave it unchanged?
10. Nobody has said a name must be filled in, so an account can be created with an empty name.
11. Can the office cancel a meal after its day has passed, for example to correct a bill for a child who was absent?
12. Nobody has said names must be unique, so two families with the same name get two accounts.
13. Should the kitchen list and the family statement show a child's allergens and class as they are now, or as they were when the meal was ordered?
14. Nobody has said how many accounts the office may create, so the office can create any number of families.
15. When a meal is cancelled, does its portion go back to the dish so that another child can order it?
16. Nobody has said what discount a family gets when the request leaves out discount_percent, so the family is stored with no discount and pays full price.
17. When a meal is cancelled, does its portion go back to the dish so that another child can order it?
18. Nobody has said what discount a family gets when it is created without discount_percent, so it is stored with a discount of 0.
19. When a family or the office cancels a single meal, is its price given back to the balance at once?
20. Nobody has said whether an account can be deleted or disabled, so a family that leaves the school keeps its access and its balance.
21. Can a published menu be changed after families have ordered from it (dishes, prices, portions), or be set back to draft?
22. Nobody has said a family's discount can change, and no call changes it, so a family keeps the discount it was created with for ever.
23. When a family has a cancelled meal on a day, does that meal still count when deciding which meal is the third of that day, or does the next order become the third?
24. Nobody has said an api_key expires, so a key keeps working for ever.
25. Can a family cancel a meal after its two-day ordering deadline, and if so, until when: until the day itself, or until the meal is served?
26. Nobody has said whether an api_key can be replaced or revoked, so a key stays valid for as long as the account exists.
27. If a dish is removed or changed in a published menu that already has meals ordered from it, what happens to those meals?
28. Nobody has said what happens when a family loses its api_key, so the old key keeps working for ever and no new key can be issued.
29. Do meals ordered by the office count toward a family's third-meal count, and do served meals count?
30. Nobody has said how a family gets a new api_key when it loses the one it was given, so a family that loses its key cannot use the service again.
31. When a meal is cancelled, does its dish portion go back into the portions left for that dish?
32. Nobody has said a payment must be positive, so a payment of -5000 lowers the balance.
33. For the half-price rule, do cancelled meals count toward a family's third meal of the day, and do meals ordered by the office count?
34. Nobody has said a child's name must be filled in, so a child can be registered with an empty name.
35. Can one child order more than one meal for the same day, for example two different dishes?
36. Nobody has said a payment must be positive, so a payment of -5000 is accepted and takes 5000 cents off the balance, even below -1000.
37. Do cancelled meals count toward the "third meal of the day" half-price rule?
38. Nobody has said a largest payment, so a payment of any size is accepted.
39. Can one child have more than one meal on the same day?
40. Nobody has said a child's class must be a real class of the school, so a child can be registered in the class "Banana".
41. If a child is allergic to nuts, must a dish marked peanuts be refused, and the other way round?
42. Nobody has said there is a largest payment, so a payment of 100000000000 cents is accepted.
43. Do meals ordered by the office count toward a family's third-meal count?
44. Nobody has said whether a payment can be corrected or taken back, so a payment entered by mistake stays on the balance.
45. Until when can a family cancel one of its meals: before the day, on the day itself, or at any time? Is the refund the same in every case?
46. Nobody has said how a child who leaves the school is removed, and no call removes a child, so the child keeps one of the family's six places.
47. Can a dish be marked vegetarian while it contains fish, eggs or milk? What does "vegetarian" mean for the school?
48. Nobody has said a payment can be reversed, so the service offers no way to take back a mistaken payment.
49. If a family's first meal of a day is cancelled, does the next meal become the second for pricing, or does the count stay as it was?
50. Nobody has said that payments go only to families, so a payment posted to a cook's account is accepted.
51. Until when can the office cancel a meal that a family ordered: the day itself, or later?
52. Nobody has said two children of one family cannot have the same name and class, so a family can register the same child twice.
53. Can the office override the allergen or vegetarian refusal for a particular order?
54. Nobody has said a payment must carry an Idempotency-Key, so a payment sent without one is recorded every time it is sent.
55. Can one child have more than one meal on the same day?
56. Nobody has said whether a payment or an order without an Idempotency-Key is refused, so it is accepted and counted every time it arrives.
57. What happens to a meal that was ordered but never served: is it still charged, and does it stay `ordered` after its day?
58. Nobody has said a payment must be above zero, so a payment of -5000 lowers the family's balance.
59. Can a published menu be changed after families have ordered from it, such as adding or removing a dish or changing its price or portions? If a dish is removed, what happens to the meals already ordered from it?
60. Nobody has said an order must carry an Idempotency-Key, so an order sent without one is placed every time it is sent.
61. After a meal is cancelled, can the same child order the same dish again for the same day?
62. Nobody has said how long an Idempotency-Key is remembered, so a key is kept and answered the same way indefinitely.
63. Can a dish be marked vegetarian while it contains an allergen such as fish, or should that be refused?
64. Nobody has said a payment has a maximum, so a payment of 100000000 cents is recorded.
65. Can a published menu be set back to draft?
66. Nobody has said which classes exist, so a child can be registered in any class, including an empty one.
67. Can a cook change or replace a published menu after families have already ordered from it, and if so, what happens to the meals already ordered for a dish that is removed or has fewer portions?
68. Nobody has said whether a refused order keeps its Idempotency-Key, so a retry with the same key gets the same refusal even after the reason is gone.
69. Can a dish have a price of 0 cents, or 0 portions when the menu is written (for example, to sell out before publishing)? What are the largest allowed prices and portions?
70. Nobody has said a payment can be reversed or corrected, so a payment typed in wrongly stays in the balance.
71. If a menu is rewritten with fewer portions than have already been ordered, what should happen?
72. Nobody has said two children of one family may not have the same name, so they are stored as two children.
73. Can a published menu be set back to draft?
74. Nobody has said whether a child's name must be unique in a family, so two children of one family can have the same name.
75. Can a cancelled menu be written or published again, for example if the school reopens the day?
76. Nobody has said what happens to a payment sent without an Idempotency-Key, so the same payment sent twice is recorded twice.
77. Are a portion count of 0 and a price of 0 allowed for a dish? Is a negative price ever allowed?
78. Nobody has said a child's allergens must be given, so a child registered without an allergens field has none and can order any dish.
79. Should cancelling a draft menu be allowed, or refused?
80. Nobody has said which classes exist, so a child can be registered in a class such as "zebra" or with an empty class.
81. What happens to a draft menu of a day the school closes: can it be deleted or cancelled, and who can do that?
82. Nobody has said how long an Idempotency-Key is kept, so a key used once keeps giving its first answer for ever.
83. Should a family that asks for a cancelled menu see the same 404 as for a draft, or should it see the cancelled menu with its status?
84. Nobody has said a child's vegetarian flag must be given, so a child registered without it is treated as not vegetarian.
85. Can a cancelled day be written or published again?
86. Nobody has said whether allergen words are case-sensitive, so "Milk" is refused as an unknown allergen.
87. Should a family see a cancelled menu with its dishes and status `cancelled`, or should it get `404`, as it does for a draft?
88. Nobody has said what a refused order does with its Idempotency-Key, so a family that retries a refused order with the same key after paying gets the same refusal again.
89. Can the office cancel a menu that is still a draft, and if so what happens to it?
90. Nobody has said that peanuts and nuts are the same allergen, so a child allergic to nuts can order a dish with peanuts.
91. Do families see a cancelled menu as a menu with status `cancelled`, or as a day with no menu (404), like a draft?
92. Nobody has said whether an allergen may be listed twice, so ["milk","milk"] is stored as sent.
93. Should the kitchen list include cancelled meals, or only the meals still to be served?
94. Nobody has said orders from one family must be checked one at a time, so two orders sent together can both pass the balance check and take the balance below -1000.
95. After the office cancels a day, may a cook write or publish a new menu for that same day?
96. Nobody has said which allergens a dish may list, so a dish with "sesame", or with an empty allergens list, is accepted and matches no child's allergens.
97. Should the kitchen list include cancelled meals, marked as cancelled?
98. Nobody has said whether a child update without an allergens field keeps the old allergens, so the child's allergens are cleared.
99. In what order should the kitchen list be shown: by class, by child name, or by the order in which meals were ordered?
100. Nobody has said how far ahead a menu can be written, so a menu can be written for 2099-01-01.
101. When the school closes and some meals of that day were already served, should the closure be refused as a whole, or should it cancel only the meals that were not served?
102. Nobody has said a dish name may not be empty, so an empty dish name is accepted.
103. In what order should the kitchen list be sorted?
104. Nobody has said whether a child can be removed or leave the school, so a child who has left stays registered and can still be ordered for.
105. What should the kitchen list return for a day with no menu, or with a cancelled menu: an empty list, or `404`?
106. Nobody has said a dish needs a name, so a dish with an empty name is accepted in a menu.
107. How far ahead may menus be written and meals ordered? Is there a limit on the horizon?
108. Nobody has said a dish price must be above zero, so a dish with price_minor -450 is accepted, and ordering it adds 450 cents to the family's balance.
109. What should the kitchen list return for a day with no menu, or with a cancelled menu: an empty list or an error?
110. Nobody has said whether nuts includes peanuts, so a child allergic to nuts can order a dish that lists only peanuts.
111. Should cancelled meals appear in the family statement, and should they count in `spent_minor`?
112. Nobody has said two dishes in one menu cannot have the same name, so a menu can list "Pasta" twice.
113. Can a family's discount be changed after the account is created? If so, does the new discount apply only to meals ordered afterwards?
114. Nobody has said there is a largest dish price, so a dish of 100000000 cents is accepted.
115. Should the statement's `meals` include cancelled meals (they still count in the month of their day)?
116. Nobody has said that a dish's allergens must come from the list of allergens, so a dish listing "sesame" is accepted and blocks no child.
117. Can a payment be zero or negative (for example, to correct a mistake), and is there a largest allowed amount?
118. Nobody has said a dish's price must be above zero, so a dish with price_minor -450 is accepted and each order from it adds money to the family's balance.
119. Can the office record a negative payment to correct a mistake or to return money to a family? Is a payment of 0 allowed?
120. Nobody has said a dish must have portions above zero, so a dish with 0 portions is accepted and can never be ordered.
121. Days and deadlines are set at midnight UTC. Is that what the school wants, or should deadlines follow the school's local midnight?
122. Nobody has said that a dish marked vegetarian cannot list fish as an allergen, so such a dish is accepted and shown as vegetarian.
123. How is a mistaken payment corrected: should the office reverse it, and should the reason be recorded?
124. Nobody has said a dish must have at least one portion, so a dish with 0 portions is accepted and can never be ordered.
125. When a family leaves the school, what happens to its account, its children and its positive balance? Is the account closed, and how is the balance paid back?
126. Nobody has said how far ahead a menu can be written, so a cook can write a menu for 2099.
127. Is `discount_percent` required when a family is created, and what is the default if it is missing?
128. Nobody has said a dish price must be above zero, so a dish with price_minor 0 can be ordered for nothing.
129. When a family takes money back from a positive balance (for example, when it leaves the school), how is that recorded, and who can do it?
130. Nobody has said a dish's allergens must come from the list of seven, so a dish with the allergen "sesame" is accepted and no child is protected from it.
131. Can a child be removed from a family, moved to another family (for example when siblings split between households), or deleted? This affects the limit of six children.
132. Nobody has said a draft menu cannot be cancelled, so cancelling a draft is accepted and that day's menu becomes cancelled.
133. Can a family's discount be changed after the family is created?
134. Nobody has said a dish price cannot be negative, so ordering a dish with price_minor -450 adds 450 cents to the balance.
135. When a family or a child leaves the school, what happens to the balance and the children, and can a child ever be removed?
136. Nobody has said allergen names are matched without regard to capitals, so a dish with the allergen "Milk" does not stop a child whose allergen is "milk".
137. Can the office register a child for a family, for example a child who joins mid-year or a family that cannot use the app?
138. Nobody has said a published menu cannot be written again as a draft, so a cook can take a published menu back to draft, and families then see no menu for that day.
139. What is the largest payment allowed, and can a payment be zero or negative (for example, to return money)?
140. Nobody has said a dish must have at least one portion, so a dish with 0 portions is published and cannot be ordered from the start.
141. Can a family's discount change after the account is created, and if so, does the new discount apply only to meals ordered afterwards?
142. Nobody has said a published menu cannot be changed after families have ordered from it, so a cook can replace its dishes and existing meals keep dishes that are no longer on the menu.
143. If a family or cook loses its api_key, how is a new one issued, and does the old key stop working at once?
144. Nobody has said a published menu cannot have its dishes replaced, so a cook can replace the dishes of a published menu, and meals already ordered keep the old dish.
145. Can money be returned from a family's balance to the family, for example when a family leaves the school or at the end of the year?
146. Nobody has said whether a menu can be written for a Sunday or a public holiday, so a menu for a Sunday is accepted.
147. How far ahead can a menu be written or published?
148. Nobody has said a published menu cannot be written back as a draft, so a cook can take a day that has orders back to draft and families then get 404 for it.
149. Must a child's class come from a fixed list of classes, or can it be any text?
150. Nobody has said a cancelled menu cannot be written again, so a cook can write a cancelled day as published, and families can order from it again.
151. Can a child be removed from a family, or moved to another family, and does that free a place in the 6-child limit?
152. Nobody has said whether a published menu can go back to draft, so a cook can set a published menu to draft and families see no dishes for that day.
153. Can two children in the same family have the same name, and what may `class` contain: any text, or only a list of classes?
154. Nobody has said a cancelled menu cannot be written or published again, so a cook can publish a cancelled day and families can order from it.
155. Should a child's allergens or vegetarian flag be editable by the office, or only by the family?
156. Nobody has said families are told when the office cancels a menu or a meal, so no message is sent to them.
157. Is the class a fixed list (for example 1A to 6C) or any text?
158. Nobody has said whether a published menu can be rewritten, so a cook can replace its dishes after families have ordered from it.
159. If a family loses its `api_key`, who can issue a new one, and should the old key stop working at once?
160. Nobody has said how many meals a child may order for one day, so a child can have several meals for the same day and each is charged.
161. If an order with an Idempotency-Key is refused, for example because the balance is too low, should a retry with the same key get the same refusal, or may it succeed later once the balance has changed?
162. Nobody has said a child can have only one meal per day, so a child can have several meals on the same day, including the same dish twice.
163. How is a family's or cook's `api_key` replaced if it is lost or leaked?
164. Nobody has said whether a cancelled menu can be written or published again, so a cook can publish it again and families can order from it.
165. How long must an Idempotency-Key be remembered? Should a key used for a payment and a key used for an order be kept apart?
166. Nobody has said whether cancelled meals count toward a family's third meal of a day, so a cancelled meal still counts toward it.
167. How long must an `Idempotency-Key` be remembered, and is it unique per caller only, or per caller and per kind of request (payment or order)?
168. Nobody has said a cancelled meal returns its portion, so the portion stays taken and the dish can sell out with cancelled meals counted.
169. Should the kitchen list show cancelled meals, and should it show served meals?
170. Nobody has said what happens when the office cancels a draft menu, so the draft becomes cancelled.
171. Can a dish have a price of 0, and what is the smallest allowed number of portions?
172. Nobody has said a cancelled meal is paid back, so a meal cancelled because a child is ill is not refunded.
173. In what order should the kitchen list be sorted?
174. Nobody has said a cancelled meal is refunded, so cancelling a meal leaves the family's balance as it was.
175. Does the -1000 cent balance floor apply to meals ordered by the office as well as by families?
176. Nobody has said whether families see a cancelled menu, so they see it with status cancelled and its dishes.
177. Should a cancelled meal appear in the family's monthly statement? If so, is it listed with status cancelled, and does its refund show in the spent amount of the month of its day?
178. Nobody has said a cancelled meal gives its portion back, so the dish's portions_left stays one lower.
179. Should a cook be able to see the balance or the statement of a family, or only the menus and the kitchen list?
180. Nobody has said until when a family can cancel a meal, so a family can cancel a meal for a day that has already passed, if it was not served.
181. May a menu for today be changed after families or the office have already ordered from it for today?
182. Nobody has said whether cancelling a menu that is already cancelled is refused, so the second cancel answers as a success and changes nothing.
183. Is there any charge or fee for a meal cancelled late or for a meal cancelled by the office?
184. Nobody has said how late a family can cancel a meal, so a family can cancel a meal for a day that has already passed.
185. Nobody has said until when the office can cancel a meal, so the office can cancel a meal for a day that has already passed.
186. Nobody has said whether a cancelled meal gives its portion back, so the dish's portions_left stays down.
187. Nobody has said at what hours a meal can be served on its day, so a cook can serve a meal at three in the morning.
188. Nobody has said whether cancelled meals count toward the third meal of a day, so they do: a family that orders two meals, cancels one, and orders another pays half for the last.
189. Nobody has said whether a child may have only one meal per day, so a child can order several dishes for the same day.
190. Nobody has said a served meal records which cook served it, so the meal does not show which cook served it.
191. Nobody has said a meal may not be served to a child whose family balance is negative, so the meal is served and the balance stays negative.
192. Nobody has said whether cancelled meals count toward the third meal of a day, so two cancelled meals make the next order a half-price meal.
193. Nobody has said whether cancelled meals appear on the kitchen list, so they appear there with status cancelled.
194. Nobody has said in what order the kitchen list comes, so its meals come in whatever order the database returns them.
195. Nobody has said that the order cut-off also applies to cancelling a meal, so a family can cancel a meal of tomorrow after the cut-off.
196. Nobody has said what the kitchen list returns for a day with no menu, so it returns 200 with an empty meals list.
197. Nobody has said what a statement for a future month shows, so a statement for 2099-01 is answered with zeros and an empty list.
198. Nobody has said whether a meal can be cancelled after its day has passed, so a family can cancel a meal of last week.
199. Nobody has said whether families can see a cancelled menu, so a family sees the cancelled menu with its dishes and status cancelled.
200. Nobody has said the order of the kitchen list, so its meals come in no set order by class or name.
201. Nobody has said families are told when their meals are cancelled on a closed day, so the service sends no message to any family.
202. Nobody has said what a statement shows for a month that does not exist, such as 2031-13, so it returns an empty statement with zero amounts.
203. Nobody has said whether a statement lists meals cancelled in that month, so such a meal appears with status cancelled.
204. Nobody has said a payment cannot be recorded on a cook's account, so a payment on a cook's account is accepted and the cook's balance stays null.
