1. Nobody has said a child's guardian must exist, so a child can be created with a guardian_id that matches no person.
2. Nobody has said a member can hold only a certain number of reservations, so a member can reserve any number of titles at once.
3. Nobody has said a day must be the next day after the open one, so the back office can open 2032-01-01 straight after 2031-05-10, and every loan due before that day is late at once.
4. Nobody has said the guardian must be an adult, so a child can be created with another child as guardian.
5. Nobody has said a member cannot reserve a title they already have on loan, so a member with a copy at home can reserve the same title and wait for another copy.
6. Nobody has said a day cannot be opened twice, so opening 2031-05-10 again is accepted and changes nothing.
7. Nobody has said an adult cannot have a guardian, so an adult created with a guardian_id keeps it and that guardian can see the adult's activity.
8. Nobody has said a member cannot reserve the same title twice, so a member can have several `waiting` reservations for one title.
9. Nobody has said a day cannot be earlier than the open one, so opening 2031-05-03 after 2031-05-10 is accepted and a return can be dated before the loan's lent_on.
10. Nobody has said when a child becomes an adult, so a child stays a child, with the child limits, at any age.
11. Nobody has said a title needs a working copy to take reservations, so a title whose copies are all `lost` accepts a reservation that waits with no end.
12. Nobody has said a name must contain text, so a librarian or member with an empty name is created.
13. Nobody has said a name can be corrected, and there is no endpoint that changes it, so a misspelled name stays as it is.
14. Nobody has said what happens to the copy when a `ready` reservation is cancelled, so the copy stays `held` for nobody and the next `waiting` member is not offered it.
15. Nobody has said two people cannot have the same name, so two members both named "Ann Lee" are created with different ids.
16. Nobody has said two people may not share a name, so two members with the same name are created and are told apart only by id.
17. Nobody has said what happens to the copy when a reservation expires, so the copy stays `held` for nobody and no member can borrow it.
18. Nobody has said an adult cannot have a guardian_id, so an adult created with a guardian_id is accepted, and that guardian can see the adult's activity.
19. Nobody has said a lost api_key can be replaced, so a member who loses their key has no way back in.
20. Nobody has said that a member who owes money cannot borrow, so a member with `owed_minor` of 5000 can borrow a copy.
21. Nobody has said a guardian_id must point to an existing person, so a child created with guardian_id 9999 is accepted.
22. Nobody has said a membership ends, so a member who has left the library can still borrow and reserve.
23. Nobody has said that a member who owes money cannot reserve, so a member with `owed_minor` of 5000 can reserve a title.
24. Nobody has said how a child becomes an adult, and no call changes kind or guardian, so a child stays a child for ever, with child limits and half late charges.
25. Nobody has said a member who owes money may not borrow, so a member who owes 5000 cents can still borrow.
26. Nobody has said that a member with a late loan cannot borrow, so a member with a late loan can borrow a copy.
27. Nobody has said api keys expire or can be revoked, so a key keeps working for ever, including after the member has left.
28. Nobody has said a member with a late loan may not borrow or reserve, so such a member can borrow and reserve.
29. Nobody has said that a payment cannot be more than the debt, so a payment of 1000 against an `owed_minor` of 300 leaves `owed_minor` at -700.
30. Nobody has said how far back activity goes, so GET activity lists every loan and reservation since the first day.
31. Nobody has said a member who owes money may not reserve, so such a member can reserve titles.
32. Nobody has said that a payment must be above zero, so a payment of -500 is accepted and raises `owed_minor` by 500.
33. Nobody has said a payment must be above 0, so a payment of -300 is accepted and raises owed_minor by 300.
34. Nobody has said a member who owes money may not renew, so such a member can renew their loans.
35. Nobody has said that a guardian pays for the loans of a child, so the debt stays on the child and the guardian's `owed_minor` does not change.
36. Nobody has said a payment cannot be more than the debt, so a payment of 1000 on a debt of 300 leaves owed_minor at -700.
37. Nobody has said a guardian's owed_minor includes the debts of their children, so an adult's owed_minor counts only the adult's own loans.
38. Nobody has said that a child pays half for a lost copy, so a child pays the full `price_minor` of the title for a lost copy.
39. Nobody has said a title needs at least one copy, so a title created with 0 copies is accepted.
40. Nobody has said a payment may not exceed the debt, so a payment larger than owed_minor leaves owed_minor below 0.
41. Nobody has said that a child becomes an adult, so a child keeps `kind` `child` and the limit of 3 open loans for life.
42. Nobody has said a price must be above 0, so a title with price_minor 0 costs its member nothing when its copy is lost.
43. Nobody has said a payment must be positive, so a payment of -300 is accepted and raises owed_minor by 300.
44. Nobody has said that an adult cannot have a `guardian_id`, so an adult created with a guardian keeps that guardian, who can see and renew the adult's loans.
45. Nobody has said two titles cannot share name and author, so the same book entered twice is accepted as two titles.
46. Nobody has said a payment must be more than 0, so a payment of 0 is accepted and changes nothing.
47. Nobody has said how many children a guardian can have, so a guardian can be the guardian of any number of children.
48. Nobody has said a child sees only titles for children, so a child's search lists adult titles with their copies.
49. Nobody has said a title must have at least one copy, so a title created with 0 copies is accepted, and any member can reserve it and wait without end.
50. Nobody has said that a guardian_id must point to a person on file, so a child can be created with a `guardian_id` that matches nobody.
51. Nobody has said a member who owes money cannot borrow, so a member who owes 2000 can still borrow a copy.
52. Nobody has said a price must be above 0, so a title with price_minor 0 is accepted and a lost copy of it costs the member nothing.
53. Nobody has said that a member can be suspended or removed, so a member who has left the library keeps working with their `api_key`.
54. Nobody has said a member with a late loan cannot borrow, so a member with a copy three weeks late can borrow another copy.
55. Nobody has said a title may not be created twice, so two titles with the same name and author are both created and both listed.
56. Nobody has said how a member gets a new key if they lose it, so a member with a lost key has no way back in.
57. Nobody has said member_id must be a member, so a loan with a librarian's id as member_id is accepted.
58. Nobody has said a child sees only titles for children, so a child's title list shows adult titles too.
59. Nobody has said that two members cannot have the same name, so two members can share one name.
60. Nobody has said a member who owes money cannot renew, so a loan of such a member renews normally.
61. Nobody has said what an empty search means, so GET /titles?search= returns all titles.
62. Nobody has said that a title must be unique by name and author, so a title entered twice is created twice, with separate copies.
63. Nobody has said a member cannot reserve a title they have on loan, so a member who holds the only copy of a title can reserve that same title.
64. Nobody has said member_id must be a member, so a loan can be made to a librarian's id.
65. Nobody has said that a title must have at least one copy, so a title created with `copies` 0 is accepted and nobody can borrow it.
66. Nobody has said a member can reserve a title only once, so the same member can have two waiting reservations for the same title.
67. Nobody has said a day may not be earlier than the last day opened, so POST /day with an earlier day moves the library back to that day.
68. Nobody has said that `price_minor` must be above zero, so a title created with `price_minor` 0 costs nothing when its copy is lost.
69. Nobody has said how many reservations a member can have, so a member can hold any number of waiting reservations.
70. Nobody has said a day may not be opened twice, so opening the same day again succeeds and changes nothing.
71. Nobody has said that a day must come after the last opened day, so opening 2031-05-01 after 2031-05-10 makes 2031-05-01 the current day.
72. Nobody has said a title must have a copy before it can be reserved, so a title with 0 copies accepts a reservation, which waits for ever.
73. Nobody has said how far ahead a day may be opened, so opening 2099-01-01 is accepted and loans made after it are dated 2099.
74. Nobody has said that a day must be the day after the last opened day, so opening 2031-12-01 straight after 2031-05-10 makes every loan due in between late as soon as it opens.
75. Nobody has said a title whose copies are all lost cannot be reserved, so reservations for it are accepted and wait for ever.
76. Nobody has said a member may not reserve a title they already have on loan, so the member can reserve the title they are borrowing.
77. Nobody has said that a day cannot be opened twice, so opening 2031-05-10 again is accepted.
78. Nobody has said a member who owes money cannot reserve, so a member with a debt can reserve, and the copy is held for them when it comes back.
79. Nobody has said a member may not reserve the same title twice, so a second reservation is accepted and the member waits twice.
80. Nobody has said which reservations are listed in a member's activity, so cancelled and expired reservations are listed with the others.
81. Nobody has said what happens to a copy when its ready reservation expires, so the copy stays held for the expired member and no waiting member gets it.
82. Nobody has said how many reservations a member may hold at once, so a member can reserve every title.
83. Nobody has said whether the admin sees the `returned` loans in a member's activity, so the admin sees them while a librarian does not.
84. Nobody has said what happens to a copy when its ready reservation is cancelled, so the copy stays held and no waiting member gets it.
85. Nobody has said what a cancelled ready reservation releases, so its copy stays held for nobody and the next waiting member is not offered it.
86. Nobody has said what a month without library days reports, so the report returns 0 for `loans`, `charged_minor` and `paid_minor`.
87. Nobody has said when a loan that is never returned becomes lost, so it stays open for ever with charge_minor 0 and counts against open_loans.
88. Nobody has said what happens to a copy when its ready reservation expires, so the copy stays held and is never released to anyone.
89. Nobody has said that a member with a `waiting` reservation for a title cannot borrow a copy of that title, so the member can borrow a copy and the reservation stays `waiting`.
90. Nobody has said a child pays half for a lost copy, so a child pays the full price_minor of the title.
91. Nobody has said an expired reservation carries a penalty, so the member can reserve again at once and nothing is recorded against them.
92. Nobody has said that a loan closed as `lost` cannot be closed as `lost` again, so closing it as `lost` again is accepted.
93. Nobody has said a lost loan cannot be closed as lost again, so closing it as lost again adds price_minor to owed_minor a second time.
94. Nobody has said the child's half rule covers lost copies, so a child pays the full price_minor for a lost copy.
95. Nobody has said how many titles a search returns at most, so a search returns every match in one answer.
96. Nobody has said what status a lost copy gets when it turns up, so it goes to available or held as for any return.
97. Nobody has said a lost loan can be closed as lost only once, so closing a lost loan as lost again adds price_minor to owed_minor a second time.
98. Nobody has said a guardian pays for a child, so a payment made to a child reduces only the child's owed_minor.
99. Nobody has said which records an admin may see, so an admin sees the returned loans in a member's activity, which a librarian does not.
100. Nobody has said a month report needs library days, so a month with no library days returns zeros.
101. Nobody has said a size limit for activity, so a member with 10000 loans gets all of them in one answer.
102. Nobody has said search results come in pages, so one search returns every matching title at once.
103. Nobody has said an order for the loans and reservations in an activity, so they come in whatever order the database returns them.
104. Nobody has said what a refused call answers, so a refused loan answers with an error status and an error text.
105. Nobody has said which months a report may cover, so a month with no library days answers zeros.
106. Nobody has said copies can be added to a title after it is created, so a title with 3 copies stays at 3 forever even when a new copy is bought.
