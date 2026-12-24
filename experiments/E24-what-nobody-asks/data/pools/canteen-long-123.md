1. When a family's third meal of a day is priced at half, does the count include meals that were later cancelled, and does a meal the office ordered for the family count toward it?
2. When a single meal is cancelled by the family or the office, is its full price returned to the family's balance?
3. When a family cancels an ordered meal, is there a deadline (for example before the day of the meal, or before the family's ordering cutoff), or can it cancel at any time until the meal is served?
4. When a family cancels a meal, does it get the full price_minor back to the balance straight away, and is the refund the same when the office cancels it?
5. The kitchen list shows each child's allergens: should the cook see the child's current allergens, or the ones they had when the meal was ordered? Allergens matter for safety, so which one should the kitchen rely on?
6. When a family cancels a meal, is the full price refunded, or is part of it kept (for example after a deadline)?
7. Is there a deadline for a family to cancel an ordered meal (for example the same two-day rule as ordering), or can it cancel at any time, including for a day that has passed?
8. When a meal is still `ordered` after its day has passed (the child never collected it), should it stay charged, be refunded, or be cancelled automatically?
9. Does the office have a deadline for cancelling a family's meal, or can it cancel an unserved meal of a past day?
10. A meal that was ordered but not collected by the end of its day: is it charged, does it stay ordered, or is it cancelled and refunded?
11. Until when can a family cancel its own meal, and until when can the office cancel a meal: until the start of the day, until the end of the day, or without limit?
12. Does the "third meal of the day" count include meals that were cancelled, meals the office ordered, and meals of all of the family's children? If a meal is cancelled, does the next one go back to full price?
13. Can one child have more than one meal on the same day, and can the same dish be ordered twice for the same child on the same day?
14. When a meal is cancelled, does its portion go back to the dish so that it can be ordered again?
15. When a meal is cancelled, does its portion go back to the dish, so that `portions_left` goes up again?
16. For ordering, does "two days before the day of the meal, that day included" mean a family can order for day D up to the end of day D-2 (UTC)? Please confirm with an example.
17. May a cook replace a menu that is already published? If yes, what happens to meals already ordered from a dish that is removed, changed, or has fewer portions than were ordered?
18. Should the kitchen list include cancelled meals (with status `cancelled`), or only meals still to be served?
19. Do the allergen and vegetarian rules also apply when the office orders a meal?
20. Can a published menu be set back to `draft` by a cook, and if so, what happens to meals already ordered from it?
21. Should a family's statement list cancelled meals, and how should they count in `spent_minor` (as zero, or as a separate refund)?
22. Does an allergy to "nuts" also block a dish containing "peanuts", or are they separate allergens?
23. Can a cancelled menu be written or published again for the same day?
24. When a cook rewrites a published menu that already has orders, may the cook change dishes, prices or portions? If so, what happens to meals already ordered from a dish that is removed or changed?
25. Should a dish marked vegetarian be refused if it contains fish, eggs or milk, or is the cook's vegetarian flag accepted as it is?
26. Should families see a cancelled menu as cancelled, or get `404` as they do for a draft?
27. When a menu is rewritten and a dish keeps its name, should the dish keep its id, or is it a new dish?
28. Can a published menu be changed by a later write (dishes added, removed, renamed, repriced, or given more or fewer portions)? If a dish with existing orders is removed or changed, what happens to those meals?
29. For the half price from the third meal, do cancelled meals count toward a family's meals for that day, and do meals ordered by the office count?
30. Can a published menu be turned back into a draft? If so, what happens to the meals already ordered from it?
31. Can a published menu be written back as a draft, and what happens to its existing orders when it is?
32. Can one child have more than one meal on the same day, and can that be the same dish twice?
33. Can a cancelled menu be written or published again for the same day? If so, can meals be ordered from it?
34. Can a cancelled menu be written or published again for the same day?
35. Should an order placed by the office be refused when it would take the balance below -1000 cents, or does the floor apply only to families?
36. Can a draft menu be cancelled or deleted, and by whom?
37. Can the office cancel a menu that is still a draft, or a day that has no menu at all?
38. Can the office record a negative payment (for example, to correct a mistake or hand money back), and is there a limit on the size of a payment?
39. When a family asks for the menu of a day that was cancelled by the office, should it see the menu with status `cancelled`, or get `404` as for a draft?
40. When a menu is rewritten, must its dishes keep their ids, or may they change?
41. Can the office change a family's discount after the account is created? If yes, does the new discount apply only to meals ordered afterwards?
42. Does a child allergic to nuts also refuse dishes with peanuts, and does a child allergic to peanuts also refuse dishes with nuts?
43. When an order is cancelled, does its portion go back to the dish so that portions_left rises again?
44. Does a child allergic to `nuts` also have to avoid dishes marked `peanuts`, and the other way round, or are the two checked separately?
45. Can one child order more than one dish for the same day, or the same dish twice? If so, is there a limit per child per day?
46. When two cooks write the same day's menu at about the same time, should the last write win, or should the second be refused?
47. Should a dish be refused when it is marked vegetarian but lists `fish`, or does the vegetarian flag stand on its own?
48. When the office orders a meal for a child, does the family's discount apply, and does that order count toward the family's "third meal" rule?
49. Can today's menu still be written, published or changed during today, or does it close at the start of the day?
50. Should cancelled meals appear in the kitchen list (with status `cancelled`), or be left out?
51. If an order is refused (for example because portions ran out, or the balance would go below -1000) and the same `Idempotency-Key` is sent again later, should the retry be tried again, or should the refusal be repeated?
52. What are the limits for a dish: may it have 0 portions, and may its price be 0?
53. Should a cancelled meal appear in the family's statement `meals` list, or only be reflected in the totals?
54. How long must an `Idempotency-Key` be remembered?
55. Must dish names be unique within one menu?
56. In what order should the kitchen list show the meals: by time of order, by class, by child name, or another way?
57. Can a payment be zero or negative? How should the office correct a payment that was entered by mistake?
58. May the office record a negative payment (a correction or money given back), and is a payment of 0 allowed?
59. How long after a payment or an order should a repeated `Idempotency-Key` still count as a repeat, and may one key be reused across a payment and an order?
60. Can a payment be recorded on a cook account? If not, what should happen?
61. Can a payment be recorded for a cook account, or only for family accounts?
62. If a payment or an order arrives with no `Idempotency-Key`, should it be refused or handled as a new request?
63. Can the office change a family's discount after the account is created? If so, does the new discount apply to meals not yet ordered?
64. Is an Idempotency-Key tied only to the caller, or also to the endpoint? If an order with a key is refused (for example because the balance would go too low), should a retry with the same key get the same refusal, or may it succeed later?
65. If the first request with a key was refused (for example, because no portions were left), should a repeat with the same key get the same refusal, or be tried again?
66. Can a child be removed from a family? If so, does removing it free one of the 6 places, and what happens to its meals already ordered?
67. Can the office register children, or change them, on behalf of a family, or only the family itself?
68. Can a child move from one family to another (for example, after a separation), and if so, what happens to the meals already ordered?
69. When a family leaves the school, what happens to a positive balance, and should the account be closed?
70. Can a child be removed or moved to another family? If a child is removed, does its place among the six children free up?
71. Can a child ever be removed from a family (for example, when leaving the school), and what happens to their past meals?
72. If a family or cook loses its `api_key`, how is it replaced, and should the old key stop working at once?
73. Is "class" free text, or is there a fixed list of classes the school uses?
74. Is `class` any text, or must it be one of the school's fixed classes?
75. What is the smallest allowed number of portions and the smallest allowed price for a dish? Can a dish be free?
76. Can a family's discount_percent be changed after its account is created? If so, who can change it, and should it apply to meals not yet ordered?
77. Should the office also be allowed to register or change children, or write and publish menus, or are only families and cooks allowed to do so?
78. Is the class of a child any text, or is there a fixed list of classes?
79. What happens to a family's balance, positive or negative, when the family leaves the school? Is closing an account needed?
80. If a family or cook loses its `api_key`, who issues a new one, and should the old key stop working at once?
81. If a meal was served to the wrong child, can the office correct it, or is serving always final?
82. If a family or cook loses its api_key, who issues a new one, and should the old key stop working at once?
83. If a family account is created without `discount_percent`, should it get 0%, or should the request be refused?
84. Should families be told when their meals are cancelled because the school closes, and how?
85. Should the -1000 cent balance limit also apply to meals the office orders?
86. Can a dish have zero portions (sold out from the start), or a price of 0 cents?
87. Can a menu be published after the families' ordering cutoff for that day? If so, can families still order from it?
88. Does the statement's `meals` list include cancelled meals, and how should spent_minor treat a meal ordered in one month and cancelled in another (is the refund counted in the month of the meal's day)?
89. Is there a limit on how far ahead a menu can be written, for example not more than a year?
90. Does the kitchen list include cancelled meals, or only ordered and served ones?
91. In what order should the kitchen list appear, beyond what the brief says (for example by class, or by child name)?
