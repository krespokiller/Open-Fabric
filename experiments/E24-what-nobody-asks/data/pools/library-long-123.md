1. May the back office open a day earlier than the current one to type in yesterday's papers after today is already open? If so, how far back can it go, and what happens to loans, returns and reservations already recorded on the later day?
2. When a copy comes back and the first waiting member cannot take it (at the loan limit, owing money, or already holding an open loan of that title), do we skip to the next waiting member, or does the copy wait for the first one?
3. When the back office skips a closed day without opening it, do the days in between still count for due dates, late days and the 3-day collection window?
4. Must each newly opened library day be later than the last one opened, and may the same day be opened twice?
5. When a member collects a copy held for them, do the loan limit, the debt rule, and the late-loan rule still apply, or does the held copy override them?
6. When a loan is renewed, is its new due date 21 days after its current due date, or 21 days after the day of renewal?
7. A copy returned 3 days late: is the late charge 25 for all 3 days (75), or 25 only for the days beyond the first two (25)? And for 10 days late, is it 250?
8. When a ready reservation expires, does its held copy go straight to the next waiting member on that day, or does it become available?
9. When a ready reservation expires because nobody collected it, does its copy go to the next waiting reservation for the title, or become available?
10. Can a member with unpaid debt (owed_minor above 0) borrow, reserve or renew? If not, from what amount is the block applied?
11. When a ready reservation is cancelled, does its held copy go to the next waiting member, or does it become available?
12. When a member cancels a ready reservation, does its copy go to the next waiting reservation for the title, or become available?
13. Can a member with a late open loan borrow or reserve anything new, or is only renewal blocked?
14. Can a member with unpaid debt (owed_minor above 0) borrow, reserve, or renew? If yes, is there any limit?
15. Can a member who owes money still borrow, reserve or renew, or should a debt above some amount block them?
16. When a held copy expires because its collect_by has passed, does it go to the next waiting reservation for that title, or back to available?
17. Can a member with a late loan borrow, reserve, or renew until that loan is returned?
18. When a child owes a charge, is it added to the child's own owed_minor, to the guardian's, or to both?
19. When a ready reservation is cancelled, does its held copy go to the next waiting reservation for that title, or become available?
20. When a loan is renewed, is the new due_on 21 days after the renewal day, or 21 days after the old due_on?
21. Should a guardian's owed_minor include the charges of the children they are guardian of?
22. When a member with a ready reservation comes to collect, may they borrow if they now have debt, a late loan, or are at their open-loan limit?
23. Does a ready reservation (copy held at the desk) also block renewal of another open copy of the same title, or only a waiting one?
24. Can a payment be larger than what the member owes, leaving a credit that lowers future charges?
25. Does a reservation that expires cost the member anything, or block their future reservations?
26. For a copy 3 days late, is the late charge 3 x 25 (the grace covers only the first two days, not a discount), or 25 (only the days after the second)? Please state the exact amount for 1, 2, 3, and 4 days late.
27. Must a payment be a positive amount, or may a librarian enter zero or a negative amount to correct a mistake?
28. Should a ready reservation block renewal of loans on its title the same way a waiting one does? The brief blocks renewal only for waiting.
29. For a child, is the price cap applied before the half, or is the child's charge half of the capped adult charge? Is the child's cap the same price_minor?
30. When a child's copy is lost, does the child pay the full price of the title or half of it, as with the late charge?
31. When a loan is renewed, is the new due_on 21 days after the old due_on, or 21 days after the renewal day?
32. For a lost copy, does a child pay the full price_minor, or half, as with late charges?
33. For a child, is the half taken from the whole late charge of the loan and rounded down once, or from each late day's 25 separately?
34. For a lost copy that is found and closed as returned, which month's report receives the difference: the month of the return day? And for a loan lent in one month and closed in another, which month gets its charge?
35. Is the price used for a lost copy and for the cap the price when the loan was made, or the price on the day the loan is closed? Can a title's price or copies be edited or deleted at all?
36. Is the price used for a lost copy and for the late charge cap the price on the day of lending, on the day of closing, or the current price, and can a title's price or details be changed later?
37. When a lost copy turns up, is its status available, or held if someone is waiting for the title?
38. Does a loan closed as lost still count toward the 5 or 3 open-loan limit and toward the rule of one open loan per title?
39. When a lost copy comes back and its loan is closed as returned, should closed_on become the return day, or stay as the day the loan was closed as lost?
40. Can a copy be marked lost or withdrawn when no loan is involved, or can copies be added or removed after a title is created?
41. When a lost copy turns up and is closed as returned, does it go to the next waiting member or become available, the same as any return?
42. When a lost copy comes back, does it go to the waiting reservations for its title like any returned copy?
43. For a child whose copy is lost, does the child pay the full price_minor, or half of it like the child's late charges?
44. Must a payment be above 0? May a payment be more than the member owes, leaving owed_minor below 0?
45. If a member with a held copy is at the open-loan limit or owes money when they come to collect it, should the desk refuse them and keep the hold, or let them take it?
46. In the activity, who sees a member's returned loans: the member, the guardian, the admin? Does the admin also not see them, as the librarian does not?
47. May a librarian take a payment for a child from the child's guardian, and does it lower the child's owed_minor?
48. Can a member reserve a title they already have on loan, or a title they already have a waiting or ready reservation for?
49. Which reservations appear in a member's activity: all of them, including cancelled and expired, or only some?
50. Does a guardian's own open_loans and owed_minor include their child's loans and debt, or does each person count only their own?
51. Can a title be reserved when it has no copies at all, or when all of its copies are lost?
52. Does a child's debt count in the guardian's owed_minor? Can a guardian pay a child's debt, and at which desk?
53. Must each new library day be later than the last one opened? May the same day be opened twice, or an earlier one?
54. When two reservations for the same title were made on the same library day, which one goes first?
55. Can a payment be larger than what the member owes, leaving a credit (negative owed_minor)? Must the amount be positive?
56. When the back office opens a day several calendar days after the last one, do the skipped calendar days count for due_on, late charges, and collect_by, as "count as days like any other" suggests?
57. Can a guardian reserve a title for a child, or only the child themselves?
58. May a member reserve a title they already have on loan, or for which they already have a waiting or ready reservation?
59. Before the first day is opened, may a member pay (POST /people/{id}/payments) or read their own activity, or only /people and /titles work?
60. Does a ready reservation for a title stop its loans from being renewed, or only waiting reservations?
61. Is there a limit on how many reservations a member can have open at once?
62. Can a member leave the library or be deactivated? What happens to their open loans, reservations, and debt then?
63. Is there a limit on how many reservations a member can have at one time?
64. May a child see adult titles in GET /titles, or only titles that are for_children?
65. Can an adult have a guardian_id? Can a child's guardian be changed? When a child comes of age, can their kind change, and what happens to their limits?
66. Should a loan marked lost count toward the open-loan limit of 5 for adults and 3 for children, since the book has not come back?
67. May members see the status and id of each copy of a title, or only the title?
68. Can a child have two guardians?
69. Can an adult borrow a title marked for children?
70. May an adult be given a guardian_id? May a child's guardian be a child? What happens when a child becomes an adult: does the kind change, and does their guardian link or their loan limit change?
71. In a member's activity, a librarian does not see returned loans. Are lost loans visible to the librarian? Does the admin see returned loans? Does a member see their own returned loans?
72. Should a child see adult titles in the search results, or only the titles for children?
73. When two reservations were made on the same library day, which goes first: the one made earlier in the day by time of entry, or by something else?
74. The table allows GET /people/{id} and activity only for "that person, librarian, admin", but the text says guardians see the child and their activity. Can a guardian read the child's person record and activity, including the child's owed_minor?
75. Should a guardian see the child's returned loans in the child's activity?
76. Does the late charge or the price of a title change if the title's price is changed after loans are out? Can a title's price, copies or for_children flag be changed at all?
77. Do guardians get the waiting count of titles as members do (null), or the number as librarians do?
78. Which reservations should a librarian see in a member's activity: all of them, or only those still waiting or ready?
79. Can a reservation be made for a title whose copies are all lost?
80. Can a child see titles that are not for children, in listing and search, or are those hidden from children?
81. Does the back office (admin) see returned loans in a member's activity, or does the privacy rule apply to admin too?
82. Can a member be removed, deactivated, or have their guardian changed? If so, what happens to their open loans and reservations?
83. Should members see the copy ids and statuses of a title (for example which copy is held for someone else), or only a count?
84. Which other people's records can a member see: only their own, their child's and their guardian's, or any member's name and record?
85. Is a renewal allowed on the day a loan is due, and can a loan be renewed by its guardian after the child has returned it?
86. Is there any penalty for an expired reservation or a no-show (a block, a lower limit, or a charge)?
87. When a child turns 18, how is their kind changed, who changes it, and what happens to the guardian link?
88. Should librarians be able to see expired reservations and cancelled ones when they look at a member's activity?
89. Is there a limit on how many reservations a member or a child may have at one time, or how many may be waiting for one title?
90. If the back office gives an adult a guardian_id, should that be refused, or stored without a guardian?
91. May a member reserve a title they currently have on loan, or one they already have a waiting or ready reservation for?
92. Do memberships ever end, for example when someone leaves the library, and if so what happens to their open loans and debts?
93. When two reservations are made on the same library day, which one goes first?
94. Can a copy be marked lost or held without a loan, for example a copy damaged on the shelf?
95. When a new copy is added to a title that has waiting reservations, is it held for the first waiting member or does it become available?
96. Is each report figure counted by the day the thing happened (lent, closed, paid)? For example, does a loan lent in May and returned late in June add its charge to June's charged_minor?
97. May a title with no copies, or with all copies lost, be reserved?
98. Can a title be created with zero copies, or with a price of zero?
99. Can a copy be withdrawn, or marked lost or damaged, without a loan being closed? Who may do it?
100. Can the same title (same name and author) be created twice as separate titles, or should it be treated as one title with more copies?
101. What does the report show for a month with no opened library days: zeros, or an error?
