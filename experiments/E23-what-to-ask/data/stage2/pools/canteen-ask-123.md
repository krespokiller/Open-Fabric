1. If a family changes a child's allergens or vegetarian setting after a meal is already ordered, should that meal stay as it is and still be served, or should it be cancelled, flagged to the kitchen, or refused?
2. Can one child have more than one meal on the same day, for example two dishes, or the same dish twice?
3. When a family cancels one of its meals, or the office cancels one meal, is the full meal price given back to the balance, and is it refunded the same way when the office closes a whole day?
4. When a meal is cancelled, does its portion go back to the dish so that another child can order it?
5. For the third-meal price rule, do cancelled meals count toward a family's first two meals of a day, do meals ordered by the office count, and do the meals of all the family's children count together?
6. When a child leaves the school or a family leaves, what should happen: can the family's account be closed, its balance paid back, and the child removed from the six-child limit?
7. Can a family cancel a meal after its day has started or has passed? If so, is it still refunded in full? The same question for the office.
8. When a meal is cancelled, whether by the family, by the office, or by a closed day, should its portion go back to the dish so that another meal can be ordered from it?
9. When a cook writes a published menu again, what happens to meals already ordered from a dish that is removed, renamed, or given fewer portions than have already been ordered?
10. For the half price from the third meal of a day, which meals count: cancelled meals, and meals the office ordered for the family?
11. When a published menu that already has orders is written again, which changes are allowed (dishes, portions, prices), and what happens to the meals already ordered?
12. Does a cancelled meal still count toward the "third meal of the same day" half price, and does that count run across all children of a family and include meals the office ordered?
13. Can a published menu be changed (dishes, prices, portions) once families have ordered from it? If yes, what happens to the existing orders? If no, from when is it locked?
14. Can a published menu be turned back into a draft, and can the menu of a cancelled day be written or published again?
15. Can one child have more than one meal on the same day, and if so, is there any limit?
16. If a child does not collect an ordered meal, does the family still pay for it?
17. Is there a deadline for a family to cancel its own meal, or can it cancel up to the day of the meal, or even after that day?
18. Can a published menu be turned back into a draft, and can a cancelled menu be written or published again for the same day?
19. Can one child order more than one meal for the same day, for example two dishes?
20. If an order or payment is refused (for example for a low balance or a sold-out dish) and the same Idempotency-Key is sent again later, should the same refusal come back even if the situation has since changed?
21. When a meal is cancelled, does its portion go back to the dish so that another meal can be ordered from it?
22. Does the allergen `nuts` also cover `peanuts`, and do any other allergens cover each other?
23. Are Idempotency-Keys kept per caller only, or per caller and per kind of request? Can the same key be used for a payment and for an order?
24. Is the family's last order day exactly two days before the meal, counted as a whole day, so that an order placed at any time on that day is accepted?
25. The family cutoff is "two days before the day of the meal, that day included". Is the last order accepted until the end of that day (23:59 UTC) or only until its start (00:00 UTC)?
26. Can a payment's amount be zero or negative? If the office records a wrong payment, is there a way to correct or reverse it?
27. Can a family cancel its own meal after the order deadline, and up to which moment, including on the day of the meal before it is served?
28. Can the office cancel a menu that is still a draft? Can a cancelled menu be published again afterwards, and do its meals come back?
29. Do "nuts" and "peanuts" overlap, so that a child allergic to nuts must also avoid dishes with peanuts, or are they separate allergens?
30. Should the office's orders follow every rule that family orders follow (allergens, the vegetarian rule, the -1000 balance limit, discount, half price), or only the later deadline?
31. For a day whose menu was cancelled, do families get `404` as for a draft, or do they see the menu with status `cancelled`?
32. When a child's allergens change after a meal was ordered, should the kitchen list show the child's current allergens or the allergens the meal was checked against?
33. Should a family see a cancelled menu with status cancelled, or should it see no menu (404), as it does for drafts?
34. Should the kitchen list include cancelled meals as well as ordered and served ones? In what order should its meals be listed?
35. Should a cook be able to see any family's account (balance and discount), or only the family itself and the office?
36. Is peanuts a kind of nuts? If a child is allergic to nuts, must dishes marked peanuts be refused for that child, and must a child allergic to peanuts be refused dishes marked nuts?
37. Should the statement's meal list include cancelled meals?
38. What should a family see when it asks for a cancelled menu: the same 404 as for a draft, or the menu with status `cancelled`?
39. Should dish allergens be limited to the same seven words as child allergens, or can cooks write other allergens on a dish?
40. Can a family's discount be changed after its account is created, and by whom? If a family is created without a discount, what is its discount?
41. Should the statement list cancelled meals in `meals` with status `cancelled`, and should they count in that month?
42. Should the kitchen list for a day include cancelled meals, marked cancelled, or only meals that are still ordered or served?
43. When a family leaves the school, what happens to its balance, its children and its api_key?
44. Can the office change a family's discount after the family is created? If so, from when does the new discount apply?
45. Should the family's monthly statement list cancelled meals, even though they net to zero?
46. Can a child be moved to another family, for example after a separation? Can a child be removed? Can two children in one family have the same name?
47. Is `class` free text, or a fixed list of school classes, and is there a rule for its format?
48. Can a family's discount be changed after the account is made? If so, who changes it, and does the change apply only to meals ordered afterwards?
49. Can a payment be zero or negative, for example to correct a mistake? Can a recorded payment be undone?
50. Can a payment be zero or negative (for example, when money is handed back in cash), and is there a largest amount for one payment?
51. When an order is refused (for example for allergens or for the balance limit), can the same `Idempotency-Key` be used again after the problem is fixed, or is that key used up?
52. Is there a limit on how far ahead a menu can be written or published?
53. When a family or cook loses its api_key, who issues a new one, and does the old key stop working?
54. Should the system refuse menus on weekends or school holidays automatically, or does the office handle those days by cancelling the menu?
55. Must every child have a class? Is the class free text, or must it be one of a fixed list of school classes?
56. What are the smallest and largest price a dish can have, and the smallest and largest number of portions?
