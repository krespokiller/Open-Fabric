1. Nobody has said a name must be filled in, so a person with an empty name is created.
2. Nobody has said that a person's name cannot be empty, so a person can be created with an empty name.
3. Nobody has said a person's name must be filled in, so a person can be created with an empty name, and two people can share a name.
4. Nobody has said two people cannot have the same name, so two people with the same name can be created.
5. Nobody has said that a flat's owner_id must belong to a person with the role owner, so a tenant can be made the owner of a flat.
6. Nobody has said an owner_id must belong to a person with role owner, so a tenant can be set as the owner of a flat.
7. Nobody has said a person's name or role can be changed; no call changes them, so they stay as created.
8. Nobody has said that a flat's tenant_id must belong to a person with the role tenant, so an owner can be made the tenant of a flat.
9. Nobody has said a flat's tenant cannot also be its owner, so one person can be both owner and tenant of the same flat.
10. Nobody has said how a person's api_key is revoked, so a former owner's key keeps working.
11. Nobody has said how a person gets a new api_key after losing the old one, so a person who loses their key cannot call the service again.
12. Nobody has said an api_key expires or can be replaced, so a key works forever and a lost key cannot be replaced.
13. Nobody has said a building needs a flat, so `POST /buildings` with an empty `flats` list creates a building with no flats.
14. Nobody has said that an api_key stops working, so a key keeps working after its person stops owning or renting any flat.
15. Nobody has said a building needs at least one flat, so a building can be created with an empty flats list.
16. Nobody has said the shares of a building must add up to 1000, so a building whose flats add up to 3000 is created.
17. Nobody has said that a building must have at least one flat, so a building can be created with an empty flats list.
18. Nobody has said the shares of a building must add up to 1000, so flats with shares totalling 900 or 1300 are accepted.
19. Nobody has said a share must be above zero, so a flat with share 0 is created.
20. Nobody has said that the shares of a building must add up to 1000, so a building whose shares add to 900 pays only 90% of its budget.
21. Nobody has said a share must be above zero, so a flat with share 0 or a negative share is accepted and pays a fee of 0 or a negative fee.
22. Nobody has said flats in one building need different names, so two flats named 2B can be created in one building.
23. Nobody has said that a share must be more than zero, so a flat with a share of 0 pays no fees.
24. Nobody has said flat names must be unique within a building, so two flats named "2B" can be created in one building.
25. Nobody has said two buildings cannot have the same name, so a building can be created with the name of another.
26. Nobody has said that flat names must be unique within a building, so a building can have two flats named 2B.
27. Nobody has said a building name must be unique, so a second building with the same name is created.
28. Nobody has said an `owner_id` must belong to a person with role owner, so a tenant can be made owner of a flat.
29. Nobody has said that flats can be added to a building after it is created, and no call does it, so a flat left out at creation can never be added.
30. Nobody has said owner_id must refer to a person who exists, so a flat can be created with an owner_id that matches nobody.
31. Nobody has said a `tenant_id` must belong to a person with role tenant, so an owner can be made tenant of a flat.
32. Nobody has said which years a budget can be entered for, so a budget for the year 1900 is accepted and charges twelve fees.
33. Nobody has said a tenant cannot be changed while the flat owes money, so the tenant of a flat that owes money can be changed.
34. Nobody has said the owner and the tenant of a flat must be different people, so one person can be both on the same flat.
35. Nobody has said that a budget total cannot be negative, so a total of -1200000 is accepted and every flat gets negative fees.
36. Nobody has said a budget total must be above zero, so a budget with total 0 or a negative total is accepted and every flat gets fees of 0 or less.
37. Nobody has said a tenant cannot be changed while the flat owes money, so `PUT /flats/{id}` changes the tenant of a flat that owes money.
38. Nobody has said that an overdue fee gets a late charge or interest, so an overdue fee stays at its amount.
39. Nobody has said which years are valid, so a budget for year 1900 or year 9999 is accepted.
40. Nobody has said a budget must be above zero, so a `total_minor` of -50000 is accepted and gives negative monthly fees.
41. Nobody has said that a flat can be exempt from fees, so every flat pays its share, including a flat that is empty or owned by the building itself.
42. The service has no endpoint to change or delete a budget, and nobody has said how a wrong budget is corrected, so a wrong total stays in force and a corrected budget for that year is refused.
43. Nobody has said which years a budget may cover, so a budget for the year 1900 is accepted.
44. Nobody has said which fee a payment covers first, so a payment covers the earliest unpaid fee first.
45. Nobody has said a payment amount must be above zero, so a payment of 0 or a negative payment is recorded as given.
46. Nobody has said a mistaken budget can be corrected or removed, so it stays as entered and its fees stay as they are.
47. Nobody has said that a payment's amount cannot be negative, so a payment of -12500 is recorded and reduces what the flat has paid.
48. Nobody has said a largest amount for one payment, so a payment of any size is recorded, and the part above what is owed waits as credit.
49. Nobody has said an unpaid fee carries no late charge, so an unpaid fee never grows.
50. Nobody has said that the same payment cannot be recorded twice, so a payment sent twice is recorded twice and counts twice.
51. Nobody has said how far back a payment's date may go, so a payment dated 1900-01-01 is accepted.
52. Nobody has said money in credit can be paid back, so `credit_minor` stays as credit forever.
53. Nobody has said how far back a payment's date can be, so a payment dated 1990-01-01 is recorded.
54. Nobody has said which fee a payment covers first, so the service covers the oldest unpaid fee first.
55. Nobody has said which due fee a payment covers first, so the service covers the oldest unpaid fee first.
56. Nobody has said that a payment can be cancelled only once, so a second cancellation of the same payment is accepted and leaves it cancelled.
57. Nobody has said a payment must be unique, so the same amount on the same date recorded twice is counted twice.
58. Nobody has said a payment must be above zero, so a payment of -12500 is recorded.
59. Nobody has said how credit is paid back, so money in credit stays on the flat's account and no call returns it.
60. Nobody has said a reason is needed to cancel a payment, so a payment can be cancelled with no reason recorded.
61. Nobody has said how far back a payment's date can go, so a payment dated 2001-01-01 is recorded and waits as credit.
62. Nobody has said that the tenant of a flat cannot change while the flat owes money, so the tenant of a flat in debt can be replaced.
63. Nobody has said a cancelled payment cannot be cancelled again, so cancelling it again answers 200 and changes nothing.
64. Nobody has said the same payment cannot be entered twice, so a payment entered twice is recorded twice.
65. Nobody has said that a flat in debt cannot ask for a repair, so a flat that owes money can ask for repairs.
66. Nobody has said a flat that owes money cannot ask for repairs, so an owner who owes money can still ask for a repair.
67. Nobody has said a flat in a building with no budget cannot take payments, so a payment to it is recorded and waits as credit.
68. Nobody has said that a repair's text cannot be empty, so a repair with an empty text is recorded.
69. Nobody has said a repair needs a text, so a repair can be asked with an empty text.
70. Nobody has said a payment can be cancelled only once, so cancelling a cancelled payment answers `200` again.
71. Nobody has said that a repair must be accepted before it is done, so a repair can go from asked straight to done.
72. Nobody has said the status of a repair must go through each step in order, so the office can move a repair from asked straight to done.
73. Nobody has said a cost must be above zero, so a repair sent as `done` with `cost_minor` -8000 is saved.
74. Nobody has said that a rejected repair cannot be accepted later, so a rejected repair can be accepted after it was rejected.
75. Nobody has said a done repair needs a cost, so a repair can be marked done with cost_minor left null.
76. Nobody has said a repair marked `done` needs a cost, so `{"status": "done"}` is accepted and `cost_minor` stays `null`.
77. Nobody has said that a done repair cannot be changed, so a done repair can be set back to accepted or given a new cost.
78. Nobody has said a cost must be above zero, so a cost of 0 or a negative cost is stored.
79. Nobody has said a repair must be accepted before it is done, so a repair in `asked` can be sent straight to `done`.
80. Nobody has said that cost_minor is required when a repair is done, so a repair can be done with cost_minor null.
81. Nobody has said which changes are allowed after done or rejected, so the office can move a done repair back to asked.
82. Nobody has said a rejected repair stays rejected, so the office can move it to `accepted`.
83. Nobody has said whether a repair's cost is charged to any flat, so the cost of a done repair never reaches any account.
84. Nobody has said a limit on the list of repairs, so GET /repairs returns every repair ever asked, with no pages.
85. Nobody has said a done repair cannot be changed, so sending `done` again with a new `cost_minor` replaces the first cost.
86. Nobody has said that a repair asked by mistake can be removed, so it stays in the list until it is rejected or cancelled by its asker.
87. Nobody has said a vote needs a minimum length, so a vote can close one second after it opens.
88. Nobody has said a repair needs text, so a repair asked with an empty `text` is saved.
89. Nobody has said that GET /repairs returns its answer in pages or with a limit, so the answer lists every repair ever asked.
90. Nobody has said only one vote may be open in a building, so several votes can be open in the same building at once.
91. Nobody has said who pays for a shared repair, so its `cost_minor` is charged to no flat and no account changes.
92. Nobody has said that a tenant sees the repairs inside their flat that the owner asked for, so the tenant does not see them.
93. Nobody has said a question is needed, so a vote can be opened with an empty question.
94. Nobody has said a flat has a limit on repairs, so one flat can have any number of repairs over time.
95. Nobody has said that a building can have only one open vote at a time, so two votes can be open in the same building at once.
96. Nobody has said a ballot counts by share, so every ballot counts as one vote, whatever the share of the flat.
97. Nobody has said a tenant cannot see flat repairs asked by the owner, so the tenant does not see them.
98. Nobody has said that the office can close a vote before its closes_at, so an open vote stays open until its closing time.
99. Nobody has said an owner may vote only once, so a second ballot from the same owner is added to the totals.
100. Nobody has said a repair list has a size limit, so `GET /repairs` returns every repair the caller sees in one answer.
101. Nobody has said that a vote can be cancelled or deleted, so a vote opened by mistake runs until its closing time.
102. Nobody has said voting stops when the vote closes, so a ballot sent after closes_at is counted.
103. Nobody has said an owner who owes money cannot ask for a repair, so that owner can ask for repairs.
104. Nobody has said whether a vote counts owners or shares, so each ballot counts as one vote and an owner with three flats has one vote.
105. Nobody has said what happens to the credit of a flat when its owner changes, so the new owner gets the credit that the old owner's payments left.
106. Nobody has said how many ballots a vote needs, so a vote in which one owner votes yes closes as `passed`.
107. Nobody has said that an owner can vote only once, so a second ballot from the same owner is counted as another vote.
108. Nobody has said a building can have only one open vote, so two votes can be open at once in one building.
109. Nobody has said that a ballot cannot be sent after closes_at, so a ballot sent after the vote is closed is still counted.
110. Nobody has said an owner can vote only once, so a second ballot by the same owner is added to the totals.
111. Nobody has said what a vote with no ballots results in, so it closes as failed, because a tie is failed and 0 to 0 is a tie.
112. Nobody has said a ballot cannot be sent after `closes_at`, so a ballot sent after `closes_at` is counted.
113. Nobody has said that an owner's ballot is checked again when the owner starts to owe money, so a ballot cast before that still counts at the close.
114. Nobody has said the office's changes must record who made them, so a payment shows no record of who recorded it.
115. Nobody has said what happens when the owner of a flat changes during an open vote, so the old owner's ballot still counts.
