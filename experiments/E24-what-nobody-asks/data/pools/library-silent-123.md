1. Nobody has said a day cannot be opened before the last open day, so the back office can open 2031-05-01 after 2031-06-01.
2. Nobody has said how many reservations a member may hold at once, so a member can hold as many waiting reservations as they like.
3. Nobody has said a day cannot be opened before a day already opened, so the back office can open 2031-05-01 after 2031-05-10.
4. Nobody has said how far apart two opened days may be, so the back office can open 2050-01-01 straight after 2031-05-10.
5. Nobody has said a member may not reserve a title they already have waiting, so a second reservation of the same title is accepted.
6. Nobody has said a day cannot be opened twice, so opening the same day again succeeds and changes nothing.
7. Nobody has said a person's name must not be empty, so a person can be created with an empty name.
8. Nobody has said a member may not reserve a title they have out on loan, so the reservation is accepted when no copy is available.
9. Nobody has said how far ahead a day can be opened, so the back office can open 2099-01-01.
10. Nobody has said names must be unique, so two members can share the same name.
11. Nobody has said a member who owes money may not borrow, reserve or renew, so a member with owed_minor above 0 keeps borrowing.
12. Nobody has said a name cannot be empty, so a librarian can be created with an empty name.
13. Nobody has said when a child becomes an adult, so a child stays a child forever, whatever their age.
14. Nobody has said a member with a late loan may not borrow, so a member whose loan is late can borrow another copy.
15. Nobody has said two people cannot share a name, so two members named "Ann Smith" are created with two separate keys.
16. Nobody has said an adult cannot have a guardian_id, so an adult created with a guardian_id keeps it.
17. Nobody has said a payment cannot be larger than the debt, so a payment of 1000 against an owed_minor of 300 leaves owed_minor at -700.
18. Nobody has said a role other than librarian or member is refused, so a person created with role "guest" is stored and returned.
19. Nobody has said a child's debt belongs to the child alone, so the guardian's owed_minor does not change when the child's debt grows.
20. Nobody has said a payment must be above zero, so a payment of 0 is accepted and changes nothing.
21. Nobody has said a child's guardian must exist, so a child is created with a guardian_id that no person has.
22. Nobody has said a guardian may make reservations for a child, so a guardian's reservation is made only on the guardian's own record.
23. Nobody has said a payment must be above zero, so a payment of -300 is accepted and raises owed_minor by 300.
24. Nobody has said when a child becomes an adult, so a child stays a child for ever.
25. Nobody has said a librarian's record cannot hold a loan, so a loan made with a librarian's id is accepted.
26. Nobody has said a payment must go to a member, so a payment on a librarian's id is accepted and counted in paid_minor.
27. Nobody has said a payment must be above zero, so a payment of -500 raises the member's owed_minor by 500.
28. Nobody has said a payment must go to a member, so a payment made to a librarian's id is accepted.
29. Nobody has said a repeated payment is recognised, so a payment sent twice, for example after a timeout, takes the money twice.
30. Nobody has said a payment cannot exceed what the member owes, so a payment of 5000 from a member who owes nothing leaves owed_minor at -5000.
31. Nobody has said a payment must be above zero, so a payment of 0 or less is accepted and a negative payment raises owed_minor.
32. Nobody has said a day cannot be earlier than the open day, so POST /day with an earlier day moves the library back to it.
33. Nobody has said whether a guardian's payment covers the child's debt, so a payment to the guardian does not change the child's owed_minor.
34. Nobody has said a payment cannot be more than the amount owed, so an overpayment makes owed_minor negative.
35. Nobody has said opening a day that is already open is refused, so it is accepted and nothing changes.
36. Nobody has said a payment cannot be taken from a librarian, so a payment for a librarian's id is accepted and returned.
37. Nobody has said a key can be replaced or revoked, so a lost key works for life.
38. Nobody has said how far a renewal moves due_on, so a renewal leaves due_on unchanged.
39. Nobody has said a price_minor must be above zero, so a title priced at 0 is accepted and its lost copy costs the member 0.
40. Nobody has said a member's debt stops borrowing and reserving, so a member who owes any amount can borrow.
41. Nobody has said a renewal costs anything, so a renewal adds nothing to owed_minor.
42. Nobody has said copies must be at least 1, so a title created with 0 copies is listed with an empty copies list.
43. Nobody has said a late loan stops borrowing, so a member with a late copy can borrow another copy.
44. Nobody has said a loan's member must be a member, so a librarian's id given as member_id can be lent a copy.
45. Nobody has said name and author cannot be empty, so a title with an empty author is created.
46. Nobody has said a membership ends, so a member keeps borrowing forever.
47. Nobody has said a child may see only for_children titles, so a child sees every title in GET /titles.
48. Nobody has said the same title cannot be created twice, so the same name and author created twice give two titles.
49. Nobody has said the admin may not see a member's returned loans, so the admin sees them in the activity.
50. Nobody has said a title needs a copy, so a title with copies 0 is created and can be reserved, and the reservation waits without end.
51. Nobody has said how many copies a title can have, so 10000 copies are created in one call.
52. Nobody has said a title's name must not be empty, so a title with an empty name is created.
53. Nobody has said a price must be above zero, so a title with price_minor 0 is accepted, its lost copies cost nothing, and its late charges are capped at 0.
54. Nobody has said a child should not see titles that are not for_children, so GET /titles lists adult titles to a child.
55. Nobody has said a title must be unique, so the same name and author entered twice gives two titles.
56. Nobody has said a title may not be entered twice, so a second title with the same name and author is created with its own copies.
57. Nobody has said only members can borrow, so a loan can be made to a librarian's id.
58. Nobody has said a title's price must be above zero, so a title created with a negative price_minor is accepted.
59. Nobody has said a title needs a name, so a title with an empty name is accepted.
60. Nobody has said a member who owes money cannot borrow, so a member who owes 5000 takes a copy.
61. Nobody has said the title list is limited, so GET /titles returns the whole catalogue in one answer.
62. Nobody has said a librarian's key stops working when they leave, so the key keeps working.
63. Nobody has said a member with an overdue loan cannot borrow, so a member with a late copy takes another one.
64. Nobody has said a child's title list hides adult titles, so a child sees titles they cannot borrow.
65. Nobody has said a member's key can be replaced, and no call replaces it, so a lost member key works for as long as the member exists.
66. Nobody has said a guardian's debt stops a child from borrowing, so a child borrows while the guardian owes money.
67. Nobody has said an empty search is refused, so a search with empty text returns every title.
68. Nobody has said an adult cannot have a guardian_id, so an adult created with a guardian_id is accepted and the guardian sees the adult's activity.
69. Nobody has said a member at the open-loan limit cannot reserve, so a member with 5 open loans reserves a title.
70. Nobody has said a loan ends when it is never returned, so a loan not returned stays open and uncharged forever.
71. Nobody has said a child becomes an adult, and no call changes kind, so a child stays a child for good.
72. Nobody has said a member who owes money cannot reserve, so a member who owes 5000 reserves a title.
73. Nobody has said which date a renewal moves due_on from, so a renewal leaves due_on unchanged.
74. Nobody has said a child's lost-copy charge is halved, so a child pays the full price_minor for a lost copy.
75. Nobody has said a member cannot reserve a title they already have on loan, so a member with an open loan of a title reserves that same title.
76. Nobody has said a loan cannot be renewed while a reservation for its title is ready, so it can be renewed then.
77. Nobody has said whether the admin may see returned loans, so the admin sees a member's returned loans in activity while librarians do not.
78. Nobody has said a member cannot hold two waiting reservations for the same title, so a member can hold two.
79. Nobody has said a child's lost price is halved, so a child pays the full price of a lost copy.
80. Nobody has said how far back a member's activity goes, so it lists every loan and reservation the member has ever had.
81. Nobody has said which of two reservations made on the same library day goes first, so the one created first goes first.
82. Nobody has said a return cannot be dated before its loan date, so after a day is reopened earlier, a copy can come back before it was lent.
83. Nobody has said how long a name may be, so a name of 10,000 characters is stored as given.
84. Nobody has said a title whose copies are all lost cannot be reserved, so a reservation waits for a copy that never returns.
85. Nobody has said a member cannot reserve a title they already have on loan, so the member can reserve it.
86. Nobody has said what happens to the copy held for a ready reservation that is cancelled, so the copy stays held for that member and no one else can borrow it.
87. Nobody has said what a renewal adds to due_on, so a renewal leaves due_on on the same day.
88. Nobody has said a member can hold only one reservation per title, so two waiting reservations for the same title are accepted.
89. Nobody has said what happens to a held copy when its reservation expires, so the copy stays held and no waiting reservation gets it.
90. Nobody has said a renewal is refused while a reservation for its title is ready, so a loan is renewed while a copy of that title is held at the desk for someone.
91. Nobody has said a member's reservations are limited, so a member can reserve every title in the catalogue at once.
92. Nobody has said what happens when a copy is held for a member who already has an open loan of that title, so the copy stays held for them, their loan of it is refused, and it stays held after the reservation expires.
93. Nobody has said a renewal is refused for a member who owes money, so a member who owes 5000 renews a loan.
94. Nobody has said a title with all copies lost cannot be reserved, so the reservation waits forever.
95. Nobody has said what happens to waiting reservations when all copies of a title are lost, so they stay waiting without end.
96. Nobody has said a lost loan cannot be closed as lost again, so closing it as lost again adds price_minor to owed_minor a second time.
97. Nobody has said a title with no copies cannot be reserved, so the reservation waits forever.
98. Nobody has said whether closed_on stays when a lost loan is returned, so closed_on changes to the day of the return.
99. Nobody has said a child's half of the late charge does not apply to a lost copy, so a child pays the full price_minor for a lost copy.
100. Nobody has said what happens to a copy held for a reservation that is cancelled, so the copy stays held and nobody can borrow it.
101. Nobody has said which month a loan belongs to in the report when it is lent in one month and returned in the next, so it counts as a loan in the month it was lent and its charge in the month it was closed.
102. Nobody has said what happens to a copy held for a reservation that expires, so the copy stays held and nobody else can borrow it.
103. Nobody has said what happens to a copy held for a reservation that expires, so the copy stays held and nobody can borrow it.
104. Nobody has said what the report shows for a month with no open library day, so GET /reports/month returns zeros.
105. Nobody has said what happens to a copy held for a ready reservation when that reservation is cancelled, so the copy stays held for that member.
106. Nobody has said a member who lets a held copy expire gets any mark against them, so they can reserve again at once.
107. Nobody has said a reservation costs anything, so a reservation adds nothing to owed_minor.
108. Nobody has said how a librarian leaves the library, so their api_key keeps working.
109. Nobody has said a member's loan limit is checked when collecting a held copy, so a member at 5 open loans can collect one.
110. Nobody has said a guardian may read the child's person record, so GET /people/{child} answers 403 to the guardian while the child's activity answers 200.
111. Nobody has said a member's open loan of a title is checked when collecting a held copy, so a member can collect a second copy of a title they have on loan.
112. Nobody has said a month with no opened library day is refused, so the report for that month returns zeros.
113. Nobody has said a month with no library day is treated as an error, so its report returns zeros.
