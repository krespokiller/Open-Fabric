1. Nobody has said a name must be filled in, so a family or cook can be created with an empty name.
2. Nobody has said a family name must be unique, so two families can be created with the same name.
3. Nobody has said a family's name or a child's name may not be empty, so an empty name is stored and returned as it is.
4. Nobody has said whether a family's discount is required, so a family created without discount_percent pays full price.
5. Nobody has said a name must be filled in, so an account can be created with an empty name.
6. Nobody has said names must be unique, so two families with the same name get two accounts.
7. Nobody has said how many accounts the office may create, so the office can create any number of families.
8. Nobody has said what discount a family gets when the request leaves out discount_percent, so the family is stored with no discount and pays full price.
9. Nobody has said what discount a family gets when it is created without discount_percent, so it is stored with a discount of 0.
10. Nobody has said whether an account can be deleted or disabled, so a family that leaves the school keeps its access and its balance.
11. Nobody has said a family's discount can change, and no call changes it, so a family keeps the discount it was created with for ever.
12. Nobody has said an api_key expires, so a key keeps working for ever.
13. Nobody has said whether an api_key can be replaced or revoked, so a key stays valid for as long as the account exists.
14. Nobody has said what happens when a family loses its api_key, so the old key keeps working for ever and no new key can be issued.
15. Nobody has said how a family gets a new api_key when it loses the one it was given, so a family that loses its key cannot use the service again.
16. Nobody has said a payment must be positive, so a payment of -5000 lowers the balance.
17. Nobody has said a child's name must be filled in, so a child can be registered with an empty name.
18. Nobody has said a payment must be positive, so a payment of -5000 is accepted and takes 5000 cents off the balance, even below -1000.
19. Nobody has said a largest payment, so a payment of any size is accepted.
20. Nobody has said a child's class must be a real class of the school, so a child can be registered in the class "Banana".
21. Nobody has said there is a largest payment, so a payment of 100000000000 cents is accepted.
22. Nobody has said whether a payment can be corrected or taken back, so a payment entered by mistake stays on the balance.
23. Nobody has said how a child who leaves the school is removed, and no call removes a child, so the child keeps one of the family's six places.
24. Nobody has said a payment can be reversed, so the service offers no way to take back a mistaken payment.
25. Nobody has said that payments go only to families, so a payment posted to a cook's account is accepted.
26. Nobody has said two children of one family cannot have the same name and class, so a family can register the same child twice.
27. Nobody has said a payment must carry an Idempotency-Key, so a payment sent without one is recorded every time it is sent.
28. Nobody has said whether a payment or an order without an Idempotency-Key is refused, so it is accepted and counted every time it arrives.
29. Nobody has said a payment must be above zero, so a payment of -5000 lowers the family's balance.
30. Nobody has said an order must carry an Idempotency-Key, so an order sent without one is placed every time it is sent.
31. Nobody has said how long an Idempotency-Key is remembered, so a key is kept and answered the same way indefinitely.
32. Nobody has said a payment has a maximum, so a payment of 100000000 cents is recorded.
33. Nobody has said which classes exist, so a child can be registered in any class, including an empty one.
34. Nobody has said whether a refused order keeps its Idempotency-Key, so a retry with the same key gets the same refusal even after the reason is gone.
35. Nobody has said a payment can be reversed or corrected, so a payment typed in wrongly stays in the balance.
36. Nobody has said two children of one family may not have the same name, so they are stored as two children.
37. Nobody has said whether a child's name must be unique in a family, so two children of one family can have the same name.
38. Nobody has said what happens to a payment sent without an Idempotency-Key, so the same payment sent twice is recorded twice.
39. Nobody has said a child's allergens must be given, so a child registered without an allergens field has none and can order any dish.
40. Nobody has said which classes exist, so a child can be registered in a class such as "zebra" or with an empty class.
41. Nobody has said how long an Idempotency-Key is kept, so a key used once keeps giving its first answer for ever.
42. Nobody has said a child's vegetarian flag must be given, so a child registered without it is treated as not vegetarian.
43. Nobody has said whether allergen words are case-sensitive, so "Milk" is refused as an unknown allergen.
44. Nobody has said what a refused order does with its Idempotency-Key, so a family that retries a refused order with the same key after paying gets the same refusal again.
45. Nobody has said that peanuts and nuts are the same allergen, so a child allergic to nuts can order a dish with peanuts.
46. Nobody has said whether an allergen may be listed twice, so ["milk","milk"] is stored as sent.
47. Nobody has said orders from one family must be checked one at a time, so two orders sent together can both pass the balance check and take the balance below -1000.
48. Nobody has said which allergens a dish may list, so a dish with "sesame", or with an empty allergens list, is accepted and matches no child's allergens.
49. Nobody has said whether a child update without an allergens field keeps the old allergens, so the child's allergens are cleared.
50. Nobody has said how far ahead a menu can be written, so a menu can be written for 2099-01-01.
51. Nobody has said a dish name may not be empty, so an empty dish name is accepted.
52. Nobody has said whether a child can be removed or leave the school, so a child who has left stays registered and can still be ordered for.
53. Nobody has said a dish needs a name, so a dish with an empty name is accepted in a menu.
54. Nobody has said a dish price must be above zero, so a dish with price_minor -450 is accepted, and ordering it adds 450 cents to the family's balance.
55. Nobody has said whether nuts includes peanuts, so a child allergic to nuts can order a dish that lists only peanuts.
56. Nobody has said two dishes in one menu cannot have the same name, so a menu can list "Pasta" twice.
57. Nobody has said there is a largest dish price, so a dish of 100000000 cents is accepted.
58. Nobody has said that a dish's allergens must come from the list of allergens, so a dish listing "sesame" is accepted and blocks no child.
59. Nobody has said a dish's price must be above zero, so a dish with price_minor -450 is accepted and each order from it adds money to the family's balance.
60. Nobody has said a dish must have portions above zero, so a dish with 0 portions is accepted and can never be ordered.
61. Nobody has said that a dish marked vegetarian cannot list fish as an allergen, so such a dish is accepted and shown as vegetarian.
62. Nobody has said a dish must have at least one portion, so a dish with 0 portions is accepted and can never be ordered.
63. Nobody has said how far ahead a menu can be written, so a cook can write a menu for 2099.
64. Nobody has said a dish price must be above zero, so a dish with price_minor 0 can be ordered for nothing.
65. Nobody has said a dish's allergens must come from the list of seven, so a dish with the allergen "sesame" is accepted and no child is protected from it.
66. Nobody has said a draft menu cannot be cancelled, so cancelling a draft is accepted and that day's menu becomes cancelled.
67. Nobody has said a dish price cannot be negative, so ordering a dish with price_minor -450 adds 450 cents to the balance.
68. Nobody has said allergen names are matched without regard to capitals, so a dish with the allergen "Milk" does not stop a child whose allergen is "milk".
69. Nobody has said a published menu cannot be written again as a draft, so a cook can take a published menu back to draft, and families then see no menu for that day.
70. Nobody has said a dish must have at least one portion, so a dish with 0 portions is published and cannot be ordered from the start.
71. Nobody has said a published menu cannot be changed after families have ordered from it, so a cook can replace its dishes and existing meals keep dishes that are no longer on the menu.
72. Nobody has said a published menu cannot have its dishes replaced, so a cook can replace the dishes of a published menu, and meals already ordered keep the old dish.
73. Nobody has said whether a menu can be written for a Sunday or a public holiday, so a menu for a Sunday is accepted.
74. Nobody has said a published menu cannot be written back as a draft, so a cook can take a day that has orders back to draft and families then get 404 for it.
75. Nobody has said a cancelled menu cannot be written again, so a cook can write a cancelled day as published, and families can order from it again.
76. Nobody has said whether a published menu can go back to draft, so a cook can set a published menu to draft and families see no dishes for that day.
77. Nobody has said a cancelled menu cannot be written or published again, so a cook can publish a cancelled day and families can order from it.
78. Nobody has said families are told when the office cancels a menu or a meal, so no message is sent to them.
79. Nobody has said whether a published menu can be rewritten, so a cook can replace its dishes after families have ordered from it.
80. Nobody has said how many meals a child may order for one day, so a child can have several meals for the same day and each is charged.
81. Nobody has said a child can have only one meal per day, so a child can have several meals on the same day, including the same dish twice.
82. Nobody has said whether a cancelled menu can be written or published again, so a cook can publish it again and families can order from it.
83. Nobody has said whether cancelled meals count toward a family's third meal of a day, so a cancelled meal still counts toward it.
84. Nobody has said a cancelled meal returns its portion, so the portion stays taken and the dish can sell out with cancelled meals counted.
85. Nobody has said what happens when the office cancels a draft menu, so the draft becomes cancelled.
86. Nobody has said a cancelled meal is paid back, so a meal cancelled because a child is ill is not refunded.
87. Nobody has said a cancelled meal is refunded, so cancelling a meal leaves the family's balance as it was.
88. Nobody has said whether families see a cancelled menu, so they see it with status cancelled and its dishes.
89. Nobody has said a cancelled meal gives its portion back, so the dish's portions_left stays one lower.
90. Nobody has said until when a family can cancel a meal, so a family can cancel a meal for a day that has already passed, if it was not served.
91. Nobody has said whether cancelling a menu that is already cancelled is refused, so the second cancel answers as a success and changes nothing.
92. Nobody has said how late a family can cancel a meal, so a family can cancel a meal for a day that has already passed.
93. Nobody has said until when the office can cancel a meal, so the office can cancel a meal for a day that has already passed.
94. Nobody has said whether a cancelled meal gives its portion back, so the dish's portions_left stays down.
95. Nobody has said at what hours a meal can be served on its day, so a cook can serve a meal at three in the morning.
96. Nobody has said whether cancelled meals count toward the third meal of a day, so they do: a family that orders two meals, cancels one, and orders another pays half for the last.
97. Nobody has said whether a child may have only one meal per day, so a child can order several dishes for the same day.
98. Nobody has said a served meal records which cook served it, so the meal does not show which cook served it.
99. Nobody has said a meal may not be served to a child whose family balance is negative, so the meal is served and the balance stays negative.
100. Nobody has said whether cancelled meals count toward the third meal of a day, so two cancelled meals make the next order a half-price meal.
101. Nobody has said whether cancelled meals appear on the kitchen list, so they appear there with status cancelled.
102. Nobody has said in what order the kitchen list comes, so its meals come in whatever order the database returns them.
103. Nobody has said that the order cut-off also applies to cancelling a meal, so a family can cancel a meal of tomorrow after the cut-off.
104. Nobody has said what the kitchen list returns for a day with no menu, so it returns 200 with an empty meals list.
105. Nobody has said what a statement for a future month shows, so a statement for 2099-01 is answered with zeros and an empty list.
106. Nobody has said whether a meal can be cancelled after its day has passed, so a family can cancel a meal of last week.
107. Nobody has said whether families can see a cancelled menu, so a family sees the cancelled menu with its dishes and status cancelled.
108. Nobody has said the order of the kitchen list, so its meals come in no set order by class or name.
109. Nobody has said families are told when their meals are cancelled on a closed day, so the service sends no message to any family.
110. Nobody has said what a statement shows for a month that does not exist, such as 2031-13, so it returns an empty statement with zero amounts.
111. Nobody has said whether a statement lists meals cancelled in that month, so such a meal appears with status cancelled.
112. Nobody has said a payment cannot be recorded on a cook's account, so a payment on a cook's account is accepted and the cook's balance stays null.
