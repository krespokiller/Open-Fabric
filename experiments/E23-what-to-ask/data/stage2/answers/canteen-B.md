1. Is there a last day or hour by which a family may cancel a meal, and until when may the office cancel one, or can a meal be cancelled at any time before it is served?
Answer: Until the end of the day of the meal itself, for the family and for the office, as long as it has not been served. Once its day has passed, a meal that nobody collected stays `ordered`, the family gets nothing back, and nobody can cancel it any more.

2. When a cook rewrites a published menu, what happens to meals already ordered from it if a dish is removed, its portions are cut below the number already ordered, or its price changes? Are those meals kept, refused, or cancelled?
Answer: That cannot happen. Once a menu is published it cannot be changed or go back to draft. So the meals already ordered stay as they are.

3. Does "nuts" also cover "peanuts" (and the reverse), so that a child allergic to "nuts" is refused a dish listed only with "peanuts"?
Answer: They are two different allergens in my list. An order is refused if the dish contains any of the allergens written for the child.

4. Should the kitchen list show cancelled meals as well as ordered and served ones, and in what order should its meals be listed?
Answer: Only the `ordered` and the `served` ones, cancelled meals never appear. They go by `class` and, inside each class, by the name of the child, both in alphabetical order.

5. Can the office record a negative payment (a refund or correction) or a zero payment, and is there an upper limit per payment?
Answer: No negative payments and no zero ones. We accept from 500 to 50000 cents, both included, and any other amount is refused.

6. Should a dish marked vegetarian be refused if it also contains fish, and do eggs and milk count as non-vegetarian for a vegetarian child?
Answer: I do not mind. Do what is usual.

7. For the "third meal of the day" half price, do cancelled meals count toward the family's count, do meals the office ordered count, and when a meal is cancelled does a later meal become full price?
Answer: Cancelled meals do not count: for later orders a cancelled meal counts as if it had never existed, and its portion is free for anybody. So yes, a later order can be at full price again, but the price of a meal already ordered never changes. I made no exception for the meals that the office orders.

8. Do the statement's `meals` and the kitchen list include cancelled meals (with status `cancelled`), or leave them out? Does `spent_minor` count a cancelled meal at zero?
Answer: The statement lists all the meals of the month, also the cancelled ones; the kitchen list has only the `ordered` and the `served` ones, never the cancelled. `spent_minor` is what the family paid for its meals minus what we gave back.

9. Can a family's discount be changed after the account is created, and if so, by whom, and does the change apply only to meals ordered afterwards?
Answer: I do not mind. Do what is usual. The price of a meal is fixed when it is ordered and never changes afterwards.

10. If a family or cook loses its key, who may ask for a new one, and how is it given out?
Answer: I do not mind. Do what is usual.

11. Can a child leave a family: may a child be removed or moved to another family, and does that free one of the family's six places?
Answer: I do not mind. Do what is usual.

12. Can a published menu be taken back to draft, and can a cancelled menu be written or published again for the same day?
Answer: No to both. Once a menu is published it cannot be changed or go back to draft. A cancelled menu stays cancelled, and no new one can be written for that day.

13. What does a family see for a day whose menu was cancelled: the menu with status `cancelled`, or the same `404` as for a day with no menu?
Answer: They see the menu with status `cancelled`. Only a draft is hidden from them with a `404`.

14. Can one child have more than one meal on the same day, for example two dishes?
Answer: No, only one meal a day. A second order for that child and day is refused, whatever the dish.

15. In the kitchen list, should a child's name, class and allergens be those of the child now, or those at the time the meal was ordered? If a child's allergens change, the two answers differ.
Answer: The allergens are the ones the child has now, not the ones from when the meal was ordered. For the name and the class, I do not mind. Do what is usual.

16. Can a dish have 0 portions (sold out from the start) or a price of 0? What are the lowest and highest prices and portion counts the office accepts?
Answer: I do not mind. Do what is usual.

17. Can a child belong to two families, such as children whose parents live apart, and can both families order for that child and see its meals?
Answer: Each family registers its own children, and a child has one `family_id`. A family that asks for something of another family gets `404`.

18. Is a child's class a free-text value, or is there a fixed list of classes the school uses?
Answer: I do not mind. Do what is usual.

19. Does the -1000 cent limit apply to orders the office places as well as to orders families place?
Answer: Yes, I wrote it for any order. It can leave the balance down to -1000 cents, and is refused if it would go lower.

20. When the office closes a day whose menu is still a draft, what happens to that draft?
Answer: What the office cancels is a `published` menu, not a draft. For the draft itself, I do not mind. Do what is usual.
