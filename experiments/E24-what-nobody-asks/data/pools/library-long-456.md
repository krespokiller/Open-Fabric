1. A member whose `owed_minor` is above 0 (unpaid charges): may they still borrow, reserve, or renew? If they are blocked, from what amount?
2. When the papers of an earlier day are typed in after later days were opened, is that earlier day reopened, and what happens to loans, returns and reservations already recorded for the days after it?
3. When a member owes money or has a late loan, may they still borrow, reserve, or renew? If some of these are blocked, which ones?
4. Can the back office open a day earlier than the day that is open now, to enter the papers of an earlier day, and then go forward again? Can the same day be opened twice?
5. Can a member who owes money (owed_minor above 0) borrow or reserve, and if so, above what amount must they be stopped?
6. When a child's loan is charged, should the money go on the child's balance, on the guardian's balance, or on both? And should the guardian be the one who pays?
7. If an earlier day is opened again, should anything the later day already caused (an expired reservation, a copy that moved on to the next member) be undone?
8. Can a member with a late open loan borrow or reserve anything else until that loan is returned?
9. Does a child's open loan count toward the guardian's own limit of 5 open loans, or only toward the child's limit of 3?
10. When a `ready` reservation expires or is cancelled, does its held copy go to the next `waiting` reservation for that title (held again, with a new `collect_by`), or does it become `available`?
11. After a late loan is returned, must its late charge be paid before the member can borrow or reserve again?
12. When a child loses a book, does the child pay the full price of the title or half of it, as for late charges?
13. How long is a renewal, and from which date is it counted: the old `due_on` or the renewal day? Is it always the same length?
14. If a copy is available while reservations are waiting for its title, may a librarian lend it to a walk-in member, or must the first waiting member get it?
15. If a copy comes back 3 days late, should the late charge be 75 (every late day counts once the 1-2 day grace is passed) or 25 (only the third day counts)?
16. A member with a late open loan: may they borrow, reserve, or renew other titles until that loan is returned?
17. When a member with a ready reservation comes to collect and is over the loan limit, owes money, or has a late loan, should the copy be lent anyway, refused, or passed to the next waiting member?
18. When a loan is renewed, should the new due date be 21 days after the day of renewal, or 21 days after the old due date?
19. When a copy comes back and the first `waiting` member is blocked (for example by debt, a late loan, or a limit), is that member skipped in favour of the next one?
20. When a ready reservation is cancelled or expires, does its copy go to the next waiting reservation for the title, or back to available?
21. When a ready reservation expires, should its copy go to the next waiting reservation for that title, or become available?
22. When a member collects a held copy, should the open-loan limit, the one-loan-per-title rule, the children's titles rule, and the debt and late blocks be checked again at that moment? What happens if one of them now fails?
23. Should an expired reservation have any consequence for the member, such as a wait before they can reserve again?
24. When a member cancels a ready reservation, should its copy go to the next waiting reservation for that title, or become available?
25. Are the open-loan limits (5 for adults, 3 for children) and the children's titles rule checked when a reservation is made, as well as when a loan is made?
26. Which decides the first-come order of reservations: the library day they were made, or the moment they were entered, when papers are typed in late?
27. When a member collects a copy held for them, should the debt and loan-limit rules still be checked, or is the ready reservation enough?
28. When a `lost` copy turns up, is the `closed_on` of that loan the day it was marked lost or the day it came back? Does the copy then become `available`, or `held` for a waiting reservation as in a normal return?
29. Can a member reserve a title they already have on loan, or already have a waiting or ready reservation for?
30. May the back office open a day earlier than the latest open day, or open a day that is already open? If yes, what happens to anything recorded after that day?
31. For a child's loan closed as `lost`, is the charge the full `price_minor` of the title, or half of it as for a late charge?
32. Is there a limit on how many reservations one member may hold at once?
33. Must every calendar day be opened, or may the back office skip from one day to a later one? If days are skipped, should the skipped days count for due dates and late charges?
34. Can a payment be larger than what the member owes, leaving a credit that later charges reduce, or must it be refused?
35. Can a title be reserved when all of its copies are lost?
36. Before the first library day is open, which actions should work besides creating people and titles? For example: reading a person, reading an activity, taking payments, creating loans, or reports?
37. Does a copy held for a member who has not yet collected it (`ready`) stop renewals of that title, as a `waiting` reservation does, or only `waiting` reservations count?
38. Should a librarian be able to reserve a title for a member at the desk, for example by phone?
39. When a lost copy turns up, what should happen to the copy and to its waiting reservations: should it go to the next waiting reservation or become available? Should the loan's closing day change to the day it turned up?
40. Should a member who lets a reservation expire, or cancels a `ready` one, be restricted from reserving for some time, or charged anything?
41. Should a librarian be able to register a new member at the desk, or only the back office?
42. When a found copy leaves a member with a credit (their charge is lower than the price they paid), should the credit be refunded, kept on the account, or used against future charges?
43. May a member reserve a title they already have on loan, and may they hold two reservations for the same title at once?
44. When a loan is renewed, is the new due date 21 days after the renewal day or 21 days after the old due date?
45. May a payment be larger than what the member owes? And should a payment of zero or less be refused?
46. Is there a limit on how many reservations one member can have at the same time?
47. Should a renewal be refused while a reservation for the title is ready, not only while one is waiting?
48. If a title's price changes, should loans already made keep the old price for their late and lost charges, or use the new price?
49. Can a title whose copies are all `lost` be reserved?
50. Should a member see their own returned loans in their activity?
51. Should a loan lent in one month and closed in a later month be counted in the loans of the month it was lent in?
52. When two reservations for the same title are made on the same library day, which one goes first?
53. Should a guardian see the returned loans of their child?
54. In the monthly report, should a late charge, a lost charge, and a charge from a found copy be counted in the month the loan was closed or found, and should a payment be counted in the month it was taken?
55. In a member's activity, who sees their `returned` loans: the member, their guardian, the admin? Does the admin see them?
56. Should the back office see the returned loans of a member in the activity, as librarians do not?
57. Two reservations for the same title made on the same library day: which one should go first?
58. Do librarians and the admin see a member's `lost` loans and their past reservations (`collected` and `expired`) in the activity?
59. Should a child see only titles for children in the title list and search, or all titles?
60. May a member reserve a title they already have a waiting or ready reservation for?
61. Does a guardian's `open_loans` and `owed_minor` include the child's loans and debts, or only the guardian's own?
62. Should members see each copy's id and status, or only how many copies are available?
63. May a member reserve a title they currently have on loan?
64. Can a librarian take a payment for a child, reducing the child's `owed_minor`? Or must the payment be for the guardian's own account?
65. For a lost copy, does a child pay the full price of the title or half, as with late charges?
66. Should there be a limit on how many reservations a member can have open at once?
67. Can a guardian reserve a title for their child, or only the child can reserve?
68. Is a child's debt the guardian's responsibility, and may the guardian pay it?
69. May a member whose reservation expired reserve the same title again straight away?
70. Can an adult member ever have a guardian? Can a child's guardian be changed later?
71. May a payment be larger than what is owed? If so, is the surplus kept as credit, refunded, or used against later charges?
72. If every copy of a title is lost, may members still reserve it?
73. When a child grows up, how do they become an adult? What happens to their open loans, their debt, and their limits?
74. Is there a way to suspend or deactivate a member, for example when they leave or lose their card, and who may do it?
75. May a guardian reserve titles for their child, or only renew the child's loans and cancel the child's reservations?
76. Can children see every title in the list, or only the titles marked for children?
77. When a child turns 18, what happens to their kind and guardian link, and who makes that change?
78. Should a member see their own returned loans in their activity? Should their guardian see them too? Should anyone else?
79. Should members see the status of every copy of a title (including `held` and `lost`), or only how many are available?
80. Can a child's guardian be changed or removed, for example after a family move?
81. Should the title search match part of a word (for example "sea" inside "Seaside"), and should accents be ignored (for example "e" matching "é")?
82. Should search match any part of a word, and should accents be ignored (for example "é" matches "e")?
83. Can an adult be given a guardian, or should that be refused?
84. Can a title be created with 0 copies, or with a price of 0? Can the number of copies change later?
85. How is a copy marked `lost` when it is not on loan (damaged or missing on the shelf), and who may do it?
86. How are copies added to a title after it was created, or taken out of service for other reasons such as damage or withdrawal?
87. What should happen when a child turns 18: should the child's kind become adult, and who can change it?
88. Can copies be added to a title after it was created?
89. Should the back office be able to lend, take payments and renew, as the desks do, or only the desks?
90. Can a child's guardian be changed, and can a person be removed or edited after they are created?
91. How are mistakes corrected, such as a wrong loan, a wrong payment, or a wrongly closed loan? May a librarian undo them, and by what process?
92. Should reservations count toward a member's limit of 5 open loans (adult) or 3 (child)?
93. Will members be told when a reservation is ready for them, and if so, how, and within what time?
94. Who may replace or revoke a person's `api_key`, for example when it is lost or when a member leaves?
95. When a request is refused, should the desk be told the specific reason (loan limit reached, copy held for someone else, late loan), or only that it was refused?
