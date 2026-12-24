1. Can the back office open a day earlier than the latest day already opened, such as yesterday's papers after today is open? Can a day that is already open be opened again, and does that move the entries made on it?
Answer: No. Only a day later than the one that is open now can be opened; the same day or an earlier one is refused. So nothing already recorded on later days is touched.

2. How does a copy become `lost` if it was never lent, such as one found missing on the shelf? Can a copy be withdrawn for good, so it no longer appears in the title's `copies`?
Answer: I do not mind. Do what is usual.

3. Can a guardian pay a child's debt? Should the guardian see the child's amount owed, and should the child's debt count in the guardian's own amount owed?
Answer: The guardian can see the child, with the amount owed, but that debt is only the child's and does not count in the guardian's own. For a guardian who pays it, I do not mind. Do what is usual.

4. If a member owes money, should they be stopped from borrowing, reserving, or renewing until they pay? If not, is there any limit on how much a member may owe?
Answer: From 1000 cents owed, that amount included, a member cannot borrow, renew or reserve. They can again when they owe less than 1000.

5. What happens when a child turns 18 or the guardian changes: can the kind or the guardian change, and what happens to the child's open loans and debts?
Answer: I do not mind. Do what is usual.

6. Can a payment be larger than what the member owes, leaving `owed_minor` negative? Can a payment be refunded or corrected, and must `amount_minor` be above 0?
Answer: They can pay a part of what they owe, but a payment for more than they owe is refused, so there is never a credit from it. For refunds, corrections and amounts that are not above 0, I do not mind. Do what is usual.

7. If a member has a late open loan, can they still borrow, reserve, or renew any other loan?
Answer: A member with a late loan cannot borrow anything else until that loan is closed, but they can still reserve. A loan that is itself late cannot be renewed; their other loans follow the renewal rules in the brief.

8. Should a member or staff member whose key is lost or who leaves the library be deactivated, and who can do that?
Answer: I do not mind. Do what is usual.

9. Can a member reserve a title they already have on loan, or one they already have a `waiting` or `ready` reservation for? Is there a limit on how many reservations one member may hold?
Answer: No. It is refused if they have an open loan of that title, or a waiting or ready reservation for it. A member can have at most 4 reservations that are waiting or ready; the collected, cancelled and expired ones do not count.

10. Can a member reserve a title that has no copies at all, or whose copies are all lost?
Answer: Yes. A title can be reserved when none of its copies is available.

11. When a loan is renewed, how many days does it gain: 21 days after the old `due_on`, or 21 days after the day of renewal when that is later?
Answer: It moves 14 days, counted from the due_on that the loan had, not from the day of the renewal.

12. Do closed days ever get opened in the system? If a `due_on` or `collect_by` falls on a day with nothing opened, is the loan late or the reservation expired on the next day that is opened?
Answer: No, we skip the days when we are closed, but they count as days like any other. So yes, on the next day that is opened after that date the loan is late, or the reservation has expired.

13. Can a librarian reserve a title on behalf of a member at the desk, or only the member themselves?
Answer: Only the member themselves makes a reservation.

14. When a lost copy turns up and its loan is closed as returned, should it go to waiting reservations the same way a returned copy does? Should the loan's closing day change to the day it turned up?
Answer: Yes, it is a copy that comes back like any other. And yes, the loan is closed again on the day it turned up, with the charge calculated as for a return on that day.

15. Can a guardian make reservations on behalf of a child, or only the child themself?
Answer: A member reserves for themselves, the child included. What a guardian can do is see the child and their activity, renew their loans and cancel their reservations.

16. Should the search ignore accents, so that "sea" finds "Séa", and should an empty `search=` return all titles?
Answer: Without a search you get all the titles. For accents and an empty search, I do not mind. Do what is usual.

17. When a child loses a copy, do they pay the full price of the title, or half of it like their late charges?
Answer: The child pays the full price of the title. The half is only for late charges.

18. Should an adult member be allowed to have a guardian, and if one is given, should it be refused?
Answer: It is the child who always has a guardian. For an adult, I do not mind. Do what is usual.

19. When a member collects a held copy, must the open-loan limit and the rule against two open loans of the same title still hold, and what happens if the member is already at the limit?
Answer: Yes, both still hold. If the member is at the limit the desk refuses, and the copy stays held until the reservation is cancelled or a day after collect_by is opened.

20. Can a guardian read the child's person record (open loans and owed amount) through the person endpoint, or only the child's activity?
Answer: Yes, a guardian can see both the child and the child's activity.
