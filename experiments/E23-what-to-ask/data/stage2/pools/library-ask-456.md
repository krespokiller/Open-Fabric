1. If a member owes money, should they be stopped from borrowing, reserving, or renewing until they pay? If not, is there any limit on how much a member may owe?
2. Can a member with money owed (owed_minor above 0) borrow, reserve, renew, or collect a held copy until they pay? If some amount is fine, what is it?
3. If a member owes money (`owed_minor` above 0), should they be refused new loans, new reservations, renewals, and collecting a held copy? If so, from what amount, or is any debt enough?
4. When a loan is renewed, is its new due date 21 days after the day of the renewal, or 21 days after the current due date?
5. When a loan is renewed, is the new due date 21 days after the day of the renewal, or 21 days after the current due date?
6. If a member has a late open loan, can they still borrow, reserve, or renew any other loan?
7. When a reserved copy is being held for a member and that reservation expires or is cancelled, does the copy go to the next waiting reservation for that title, or does it become available?
8. When a member does not collect a ready copy by collect_by, what happens to that copy: does it go to the next waiting reservation for the title, or does it become available?
9. When a loan is renewed, how many days does it gain: 21 days after the old `due_on`, or 21 days after the day of renewal when that is later?
10. Can the back office open a day that is earlier than the latest day already opened, or open the same day twice? If so, what happens to loans, returns, and reservation expiries already recorded for the later days?
11. When a member cancels a ready reservation, what happens to the copy held for them: does it go to the next waiting reservation, or does it become available?
12. When a `ready` reservation expires or the member cancels it, does the held copy go to the next `waiting` reservation for that title, or does it become `available`?
13. When a lost copy turns up and its loan is closed as returned, should it go to waiting reservations the same way a returned copy does? Should the loan's closing day change to the day it turned up?
14. Can a payment be larger than what the member owes, leaving a credit? If so, is the credit used against later charges or paid back in cash? Must a payment be more than zero?
15. Do closed days ever get opened in the system? If a `due_on` or `collect_by` falls on a day with nothing opened, is the loan late or the reservation expired on the next day that is opened?
16. When a child loses a copy, do they pay the full price of the title, or half of it like their late charges?
17. Can a member with a late open loan still borrow or reserve other titles, or does lateness block only renewals?
18. Can the back office open a day earlier than the latest day already opened, such as yesterday's papers after today is open? Can a day that is already open be opened again, and does that move the entries made on it?
19. Can a payment be more than what the member owes, leaving them with a credit? Are zero or negative payments refused?
20. Can the back office open a day earlier than the last day opened, or open the same day twice? If it can, do the loans, charges, and expiries already recorded on the later days stay as they are?
21. When two reservations are made on the same library day, which one goes first: the one whose request came in first, or some other order?
22. Can a guardian pay a child's debt? Should the guardian see the child's amount owed, and should the child's debt count in the guardian's own amount owed?
23. Can a guardian pay the debt of a child at the desk, or must the child's debt be paid by the child's own record only?
24. Can a payment be larger than what the member owes, leaving `owed_minor` negative? Can a payment be refunded or corrected, and must `amount_minor` be above 0?
25. Who may see a member's returned loans: only the member, or also the guardian and the admin?
26. What happens when a child turns 18 or the guardian changes: can the kind or the guardian change, and what happens to the child's open loans and debts?
27. Does a child's debt count in the guardian's `owed_minor`, and can a guardian pay for the child, or must the child's debt be paid by the child?
28. Should a ready reservation (a copy already held for someone) stop a loan from being renewed, the same way a waiting reservation does?
29. When a member collects a held copy, must the open-loan limit and the rule against two open loans of the same title still hold, and what happens if the member is already at the limit?
30. When a child loses a copy, is the charge the full `price_minor` as for an adult, or half, as for a late charge?
31. Can a member reserve a title they already have on loan, or already have waiting or ready for themselves? Is there a limit on how many reservations a member may hold at once?
32. Does a renewal stop when only a ready reservation exists for the title, meaning a copy is held and not yet collected, or only when a reservation is waiting?
33. Can a member reserve a title they already have on loan, or one they already have a `waiting` or `ready` reservation for? Is there a limit on how many reservations one member may hold?
34. Can a librarian reserve a title on behalf of a member at the desk, or only the member themselves?
35. Can a member reserve a title that has no copies at all, or whose copies are all lost?
36. Does an `expired` reservation cost the member anything, or block their future reservations or loans?
37. When several reservations were made on the same library day, which one is first?
38. Can a member reserve a title they already have on loan, and can one member hold two waiting reservations for the same title?
39. How does a copy become `lost` if it was never lent, such as one found missing on the shelf? Can a copy be withdrawn for good, so it no longer appears in the title's `copies`?
40. Are two titles with the same name and author the same title, or separate titles that happen to match?
41. Is there a limit on how many reservations one member can hold at a time?
42. In a member's activity, is a member's `returned` loan hidden from the admin too, as it is hidden from librarians?
43. Should an adult member be allowed to have a guardian, and if one is given, should it be refused?
44. When two reservations are made on the same library day, which one counts as made first: the one made earlier by clock time, or the one entered first at the desk?
45. Can a guardian make reservations on behalf of a child, or only the child themself?
46. What happens when a child turns 18: do they become an adult, and can their guardian be changed or removed?
47. Can a payment be taken before the first library day is opened, since the payments path starts with /people?
48. What happens when a child turns 18: does `kind` change to adult automatically or on request, and does the guardian link end? Can a child's guardian be changed?
49. Before the first library day is opened, should payments, activity, and reservations work, or only people and titles as the brief says?
50. Can a child see and search titles that are not for children? Can members see the copy list and copy statuses of a title?
51. Can a title have zero copies when created, and can a title whose copies are all `lost` or `held` be reserved?
52. If every copy of a title is lost, can members still reserve it, and what happens to the reservations already waiting?
53. Can a guardian read the child's person record (open loans and owed amount) through the person endpoint, or only the child's activity?
54. In the title list, how are accented letters sorted, and in what order are titles that tie on both `name` and `author`?
55. Can copies be added to a title later, or taken out of the library permanently? If so, how does that affect the copy count and waiting reservations?
56. In a member's activity, who sees the returned loans: the member, the guardian, the admin? Who sees cancelled and expired reservations?
57. Should the search ignore accents, so that "sea" finds "Séa", and should an empty `search=` return all titles?
58. Should a member or staff member whose key is lost or who leaves the library be deactivated, and who can do that?
59. Can an adult member have a `guardian_id`, or must it be null for adults?
