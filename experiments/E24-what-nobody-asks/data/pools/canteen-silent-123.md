1. Nobody has said a length or character rule for names, so a family or cook can be created with an empty name or a name of 10,000 characters.
2. A family created without `discount_percent` is stored with a discount of 0, so its meals are priced at full price.
3. Nobody has said a child's name cannot be empty, so a child registered with an empty name is stored and returned with that empty name.
4. Nobody has said a family can be deleted, deactivated or closed, so a family that leaves the school keeps its balance and can keep ordering.
5. Nobody has said a family's discount can change, and there is no endpoint for it, so a family keeps the discount it was created with for as long as it exists.
6. Nobody has said which classes exist, so a child registered in class `""` is accepted.
7. Nobody has said what discount a family gets when `discount_percent` is left out of `POST /accounts`, so it gets 0.
8. An account can be created with an empty name.
9. Nobody has said two children of one family cannot share a name, so a family can register two children with the same name, each using one of its six places.
10. Nobody has said account names must be unique, so two families with the same name can both be created.
11. Two accounts with the same name can be created.
12. Nobody has said a child can be removed, so a child registered by mistake stays on the family's account and keeps using one of its six places.
13. Nobody has said a family's discount can be changed later, and no endpoint does it, so a family keeps the discount it got on creation.
14. Nobody has said a family can be closed when it leaves the school, so its account and balance stay, and it can still order meals.
15. Nobody has said what discount a family gets when `discount_percent` is left out, so the family is stored with a discount of 0.
16. Nobody has said an `api_key` can be replaced or revoked, so a leaked key works for ever.
17. A family's positive balance is never paid back when the family leaves, so the money stays on the account.
18. Nobody has said a cook's account cannot have a discount, so a cook created with `discount_percent` 20 is returned with `discount_percent` null.
19. Nobody has said a payment must be above zero, so a payment of -5000 is accepted and lowers the balance.
20. A payment with `amount_minor` of 0 is recorded and answered with `201`.
21. Nobody has said how a lost `api_key` is replaced, so a family that loses its key has no way to get a new one.
22. Nobody has said a largest payment, so one payment of 1,000,000,000 cents is accepted.
23. A payment with a negative `amount_minor` is recorded and lowers the balance, and nothing stops it from going below -1000 cents.
24. Nobody has said a key can be revoked, so a cook who leaves the school keeps a working key.
25. Nobody has said a payment can only go to a family, so a payment to a cook's id is accepted with `201` and the answer shows a `null` balance.
26. Nobody has said a largest payment, so a payment of 10000000000 cents is accepted.
27. Nobody has said a family account can be closed, so a family that has left the school keeps its balance and can still order.
28. Nobody has said an `Idempotency-Key` is required on a payment, so a payment sent without the header is recorded again on every send.
29. A payment sent to a cook's account is accepted and recorded, although cooks have no balance.
30. Nobody has said a payment can go only to a family, so a payment sent to a cook's id is accepted and recorded.
31. Nobody has said how long an `Idempotency-Key` is remembered, so a key is remembered for ever and an old key returns its old answer.
32. A payment sent without an `Idempotency-Key` is recorded, and the same request sent again is recorded again.
33. Nobody has said a payment must be above zero, so a payment of `-5000` is accepted and lowers the family's balance by 5000.
34. Nobody has said a child's name may be empty or any length.
35. Nobody has said how long an `Idempotency-Key` is remembered, so it is remembered forever.
36. Nobody has said a payment has an upper limit, so a payment of 100000000000 cents is accepted.
37. Nobody has said a class must be one the school has, so a child can be registered in class "Zed".
38. A child can be registered with an empty name.
39. Nobody has said a payment must carry an `Idempotency-Key`, so a payment sent without one is counted every time it is sent.
40. Nobody has said a child who has left the school can be taken off the family, so that child stays registered, still counts toward the 6 children, and can still be ordered for.
41. A child can be registered with any text as `class`, including an empty string.
42. Nobody has said how long an `Idempotency-Key` is remembered, so a key is kept forever and a later request with it gets the first answer again.
43. Nobody has said an allergen list may not repeat a word, so `["milk", "milk"]` is stored as given.
44. A child can be registered with the same name and class as another child of the same family, and both count toward the 6 children.
45. Nobody has said a dish price must be above zero, so a dish with `price_minor` 0 can be ordered for free.
46. Nobody has said a family may not remove an allergen of its child without a check, so a family can delete a child's milk allergy alone.
47. A child's `allergens` list can repeat a word, such as `["milk", "milk"]`, and it is stored as sent.
48. Nobody has said a dish price cannot be negative, so ordering a dish with `price_minor` -450 adds 450 cents to the family's balance.
49. Nobody has said a child can be changed from vegetarian to not vegetarian at any time, so a family can do it on the day of the meal.
50. A child with the allergen `nuts` can order a dish with the allergen `peanuts`, because nobody has said that `nuts` covers `peanuts`.
51. Nobody has said a dish must have at least one portion, so a dish with `portions` 0 is published and can never be ordered.
52. Nobody has said a dish's allergens must come from the allergen list, so a dish listing `sesame` is accepted and no child is refused for it.
53. A dish marked `vegetarian: true` with the allergen `fish` is accepted, and a vegetarian child can order it.
54. Nobody has said portions cannot be negative, so a dish with `portions` -5 is accepted.
55. Nobody has said a dish's `price_minor` must be above zero, so a dish priced -450 is accepted and ordering it adds 450 to the balance.
56. A dish can be written with a `price_minor` of 0, and it can be ordered for nothing.
57. Nobody has said a dish name cannot be empty, so a dish with name `""` is published.
58. Nobody has said a dish's `portions` must be above zero, so a dish with 0 portions is accepted and can never be ordered.
59. A dish can be written with a negative `price_minor`, and ordering it adds money to the family's balance.
60. Nobody has said a dish must name its allergens, so a dish with `allergens` `[]` is treated as free of allergens.
61. Nobody has said a dish name may not repeat on the same menu, so two dishes named "Soup" are accepted.
62. A dish can be written with `portions` of 0, and it can never be ordered.
63. Nobody has said two dishes in one menu cannot share a name, so a menu with two dishes called "Pasta" is saved as given.
64. Nobody has said how far ahead a menu can be published, so a menu can be published for a day in 2040.
65. A dish can be written with any number of `portions`, with no largest value.
66. Nobody has said a published menu cannot be overwritten, so a draft written over a published day removes its dishes from ordering.
67. Nobody has said a published menu cannot be written again, so a cook can change its dishes after families have ordered from them.
68. A dish can be written with an empty name.
69. Nobody has said what happens to meals whose dish is dropped from a rewritten menu, so they stay `ordered` and still appear in the kitchen list.
70. Nobody has said what happens to meals ordered from a dish that a cook leaves out of a rewritten menu, so those meals stay `ordered` for a dish that is no longer on the menu.
71. Two dishes with the same name can be written in one menu.
72. Nobody has said a cancelled menu cannot be written again, so a cook can publish a cancelled day and open it for orders again.
73. Nobody has said a cook cannot set `portions` below the number already ordered, so a dish with 50 orders can be set to 2 portions and `portions_left` becomes -48.
74. A menu can be written for a day years ahead, such as 2099-12-31, since nobody has said how far ahead a menu may be written.
75. Nobody has said a draft menu cannot be cancelled, so cancelling a draft returns it with status `cancelled`.
76. Nobody has said what the cancel endpoint does with a draft, so a draft menu cancelled by the office becomes `cancelled`.
77. A menu for tomorrow can be published at 23:59 UTC today, and the office can order meals for it at once.
78. Nobody has said what families see of a cancelled menu, so they see it with status `cancelled`.
79. Nobody has said whether a cancelled menu can be cancelled again, so the second call answers `200` and changes nothing.
80. A `PUT` on a published menu that already has meals ordered replaces all its dishes, and the existing meals stay as they are.
81. Nobody has said how far ahead a menu can be written, so a menu for 2099-01-01 is accepted.
82. Nobody has said a family can order the same dish twice for the same child on the same day, so the second order is accepted at full price.
83. A published menu can be written again as `draft` with `PUT`, and families then get `404` for it, while meals already ordered stay `ordered`.
84. Nobody has said a meal cancelled one by one gives its price back, so the family's balance stays reduced.
85. Nobody has said whether cancelled meals count toward the third meal of a family on a day, so they count, and a third order is half price even when two earlier meals were cancelled.
86. A cancelled menu can be written again with `PUT` and published, and its meals that were cancelled stay `cancelled`.
87. Nobody has said a meal cancelled one by one gives its portion back, so the dish stays one portion shorter.
88. Nobody has said a cancelled meal gives its portion back to the dish, so the portion stays taken and the dish can run out.
89. A `POST /menus/{day}/cancel` on a `draft` menu changes it to `cancelled`.
90. Nobody has said a closed day gives its portions back, so the portions of the cancelled meals stay taken.
91. Nobody has said a meal cancelled by a family is refunded, so the family pays for a meal it cancelled.
92. A family that asks for the menu of a cancelled day gets the menu with status `cancelled`, not `404`.
93. Nobody has said a family can cancel a meal of a past day, so a family can cancel an `ordered` meal from last week and it becomes `cancelled`.
94. Nobody has said a cutoff for cancelling a meal, so a family can cancel a meal for a day that has already passed and get its price back.
95. A meal cancelled by a family or by the office is not refunded, so its price stays deducted from the balance.
96. Nobody has said a child can have only one meal per day, so the same child can have two different meals ordered on one day, each charged.
97. Nobody has said the kitchen list leaves out cancelled meals, so a cancelled meal still appears on the list with status `cancelled`.
98. A cancelled meal does not give its portion back, so the dish's `portions_left` stays lower.
99. Nobody has said a child can have only one order per dish per day, so the same child can order the same dish twice on one day.
100. Nobody has said an order for the kitchen list, so the meals come in whatever order the database returns them.
101. A cancelled meal still counts as one of the family's meals for that day when the third meal's half price is decided.
102. Nobody has said a child's allergen list cannot repeat a word, so `["milk", "milk"]` is stored as given.
103. Nobody has said what the office gets when it cancels a day that has no menu, so the call answers `404` and nothing else happens.
104. A child can be ordered the same dish twice on the same day.
105. Nobody has said which order the kitchen list follows, so its meals come back in the order they were stored.
106. Nobody has said families are told when their meals are cancelled by a closed day, so the service sends no message and families learn only when they look.
107. A family can cancel a meal for a day that has already passed, if the meal was not served.
108. Nobody has said whether cancelled meals appear in the kitchen list, so they appear there with status `cancelled`.
109. The kitchen list includes cancelled meals with status `cancelled`, because nobody has said to leave them out.
110. Nobody has said whether cancelled meals appear in a statement, so they appear there with status `cancelled`.
111. The kitchen list comes in no particular order, in whatever order the database returns the meals.
112. Nobody has said a statement can be asked for a future month, so `month=2040-01` returns an empty `meals` list and zero sums.
113. No family is told that a day is closed or that one of its meals was cancelled, because nobody has said families are told.
114. Nobody has said a meal can be served for a child whose family has a negative balance, so the meal is served and the balance stays below zero.
115. Nobody has said how a lost or leaked `api_key` is replaced, so the old key keeps working for good.
116. Nobody has said a family can see a menu after its day has passed, so families can still see yesterday's menu.
