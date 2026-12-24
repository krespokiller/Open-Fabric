1. Can a family cancel a meal after its day has started or has passed? If so, is it still refunded in full? The same question for the office.
Answer: On the day itself, yes, but nothing goes back to the balance; the whole price goes back only if it is cancelled before that day. Once its day has passed, a meal that nobody collected stays `ordered`, the family gets nothing back, and nobody can cancel it any more. It is all the same for the office.

2. When a published menu that already has orders is written again, which changes are allowed (dishes, portions, prices), and what happens to the meals already ordered?
Answer: None. Once a menu is published it cannot be changed or go back to draft. So nothing happens to the meals already ordered.

3. For the third-meal price rule, do cancelled meals count toward a family's first two meals of a day, do meals ordered by the office count, and do the meals of all the family's children count together?
Answer: Cancelled meals do not count: for later orders a cancelled meal counts as if it had never existed, and its portion is free for anybody. It is the third meal of the family for that day, so all its children count together, and I made no exception for the meals that the office orders.

4. Can one child have more than one meal on the same day, and if so, is there any limit?
Answer: No, only one meal a day. A second order for that child and day is refused, whatever the dish.

5. When a child leaves the school or a family leaves, what should happen: can the family's account be closed, its balance paid back, and the child removed from the six-child limit?
Answer: I do not mind. Do what is usual.

6. When a family or cook loses its api_key, who issues a new one, and does the old key stop working?
Answer: I do not mind. Do what is usual.

7. Can the office change a family's discount after the family is created? If so, from when does the new discount apply?
Answer: I do not mind. Do what is usual. The price of a meal is fixed when it is ordered and never changes afterwards.

8. Can a payment's amount be zero or negative? If the office records a wrong payment, is there a way to correct or reverse it?
Answer: No, neither zero nor negative. For correcting a wrong payment, I do not mind. Do what is usual.

9. Is peanuts a kind of nuts? If a child is allergic to nuts, must dishes marked peanuts be refused for that child, and must a child allergic to peanuts be refused dishes marked nuts?
Answer: They are two different allergens in my list. An order is refused if the dish contains any of the allergens written for the child.

10. For a day whose menu was cancelled, do families get `404` as for a draft, or do they see the menu with status `cancelled`?
Answer: They see the menu with status `cancelled`. Only a draft is hidden from them with a `404`.

11. Can a published menu be turned back into a draft, and can the menu of a cancelled day be written or published again?
Answer: No to both. Once a menu is published it cannot be changed or go back to draft. A cancelled menu stays cancelled, and no new one can be written for that day.

12. Should the kitchen list include cancelled meals as well as ordered and served ones? In what order should its meals be listed?
Answer: Only the `ordered` and the `served` ones, cancelled meals never appear. They go by `class` and, inside each class, by the name of the child, both in alphabetical order.

13. Should the statement list cancelled meals in `meals` with status `cancelled`, and should they count in that month?
Answer: Yes, the statement lists all the meals of the month, also the cancelled ones. A meal belongs to the month of its day, also when it was cancelled in another month.

14. Should dish allergens be limited to the same seven words as child allergens, or can cooks write other allergens on a dish?
Answer: The only allergens are `gluten`, `milk`, `eggs`, `fish`, `nuts`, `peanuts` and `soy`. Any other word is refused.

15. When a meal is cancelled, whether by the family, by the office, or by a closed day, should its portion go back to the dish so that another meal can be ordered from it?
Answer: Yes. For later orders a cancelled meal counts as if it had never existed, and its portion is free for anybody.

16. Must every child have a class? Is the class free text, or must it be one of a fixed list of school classes?
Answer: I do not mind. Do what is usual.

17. Is there a limit on how far ahead a menu can be written or published?
Answer: It can be for today or a later day, never for a day that has passed. Beyond that, I do not mind. Do what is usual.

18. What are the smallest and largest price a dish can have, and the smallest and largest number of portions?
Answer: I do not mind. Do what is usual.

19. When an order is refused (for example for allergens or for the balance limit), can the same `Idempotency-Key` be used again after the problem is fixed, or is that key used up?
Answer: As I wrote, the same key again from the same caller counts only once and gets the first answer again. Beyond that, I do not mind. Do what is usual.

20. If a child does not collect an ordered meal, does the family still pay for it?
Answer: Yes. It stays `ordered`, the family gets nothing back, and nobody can cancel it any more once its day has passed.
