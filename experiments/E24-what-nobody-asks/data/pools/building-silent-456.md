1. Nobody has said how long a person's name may be or that it must be given, so a person with an empty name is created.
2. Nobody has said a grace period, so a fee for May is owed from 1 May, and an account read on 2 May still shows it as owed if it is not yet paid.
3. Nobody has said a name must not be empty, so a person is created with an empty name.
4. Nobody has said that names must be unique, so two people with the same name are created as two people, each with its own key.
5. Nobody has said a late fee or interest, so a fee paid three months late is charged the same amount as a fee paid on time.
6. Nobody has said owner_id must be a person with the role owner, so a tenant can be set as the owner of a flat.
7. Nobody has said that an owner_id must belong to a person with role owner, so a tenant can be set as the owner of a flat.
8. Nobody has said which fee a payment covers first, so a payment that does not cover all owed fees fills them oldest month first.
9. Nobody has said tenant_id must be a person with the role tenant, so an owner can be set as the tenant of a flat.
10. Nobody has said that owner_id and tenant_id must refer to existing people, so an id that matches nobody is stored as given.
11. Nobody has said a payment must be above zero, so a payment of 0 or of -5000 is recorded and changes the account.
12. Nobody has said one person cannot both own and rent the same flat, so the same person can be set as owner and tenant of one flat.
13. Nobody has said that a person can be removed or deactivated, so a former owner keeps their api_key and it keeps working.
14. Nobody has said a largest payment, so a payment with one extra zero by mistake is recorded and goes to credit.
15. Nobody has said a lost api_key can be replaced, so a person who loses their key cannot use the service again.
16. Nobody has said that an api_key expires or can be replaced, so a leaked key works for ever.
17. Nobody has said the same payment cannot be recorded twice, so a second payment with the same amount and date is recorded and counts again.
18. Nobody has said what happens to the api_key of a person who owns or rents no flat, so the key keeps working.
19. Nobody has said that a building needs at least one flat, so a building with an empty list of flats is created.
20. Nobody has said a payment can be cancelled only once, so cancelling a payment that is already cancelled answers 200 with status cancelled.
21. Nobody has said a building must have at least one flat, so a building with an empty flats list is created.
22. Nobody has said that flat names must be unique within a building, so two flats called "2B" are created in one building.
23. Nobody has said a flat that owes money may not ask for repairs, so an owner in arrears can still ask for a repair.
24. Nobody has said the shares of a building must add up to 1000, so a building whose shares add up to 800 is created and each flat pays its own share.
25. Nobody has said that the shares of a building must add up to 1000, so a building whose shares add up to 1500 is created and the budget is split by those shares.
26. Nobody has said the cost of a repair is charged to any flat or budget, so the cost_minor of a done repair touches no account, fee or budget.
27. Nobody has said a share must be above zero, so a flat with a share of 0 is created and pays a fee of 0 each month.
28. Nobody has said that a share must be above zero, so a flat with a share of 0 or a negative share is created and pays no fee or a negative one.
29. Nobody has said a done repair must have a cost, so the office can mark a repair done with cost_minor null.
30. Nobody has said flat names must be unique in a building, so two flats named "2B" can be created in one building.
31. Nobody has said what a PUT /flats/{id} does with a field it leaves out, so a PUT with only owner_id sets tenant_id to null.
32. Nobody has said a cost must be above zero, so a done repair can carry a cost of 0 or a negative cost.
33. Nobody has said a flat must have an owner when it is created, so a flat created with owner_id null has no owner.
34. Nobody has said that a flat's tenant cannot change while the tenant has open repairs, so the old tenant's asked repairs stay open and that person can still cancel them.
35. Nobody has said a rejected repair stays rejected, so the office can accept it later.
36. Nobody has said owner_id cannot be null in a change, so an owner can be removed from a flat that owes nothing, and the flat has no owner.
37. Nobody has said what happens to the credit of a flat when its owner changes, so the credit stays with the flat and the new owner uses it.
38. Nobody has said a done repair stays done, so the office can set it back to accepted.
39. Nobody has said the tenant of a flat cannot change while it owes money, so its tenant can change while it owes money.
40. Nobody has said which owner pays fees that fell due before an owner change, so the new owner owes them.
41. Nobody has said a deadline for the office to answer, so an asked repair can stay asked for years without anyone being reminded.
42. Nobody has said what happens to the credit of a flat when its owner changes, so the new owner sees and uses that credit.
43. Nobody has said that a flat can be added to a building after the building is created, and there is no endpoint for it, so a new flat cannot be entered at all.
44. Nobody has said a repair must have text, so a repair with an empty text is accepted.
45. Nobody has said a budget total must be above zero, so a budget of 0 can be entered and every flat pays a fee of 0.
46. Nobody has said that a wrong budget can be corrected, and there is no endpoint for it, so a budget entered wrong keeps its twelve fees for ever.
47. Nobody has said that an urgent repair, such as a gas smell or a flood, goes first, so it sits in the list by its request date, below newer repairs.
48. Nobody has said a range for the budget year, so a budget for year 1900 or 9999 is accepted.
49. Nobody has said that a budget total must be above zero, so a budget of 0 or below zero is accepted and gives fees of 0 or less.
50. Nobody has said a limit on accepted repairs, so one person can have any number of accepted repairs at the same time.
51. Nobody has said the fees of a budget begin no earlier than the building's creation, so a budget for a year before the building existed charges months before the flats existed.
52. Nobody has said which years a budget may be for, so a budget for the year 1900 or 9999 is accepted.
53. Nobody has said a page size, so GET /repairs answers with every repair the caller can see in one reply.
54. Nobody has said which fee a payment covers first, so a payment covers the oldest unpaid fee first.
55. Nobody has said that a late fee or interest is charged on unpaid fees, so a fee left unpaid for years adds nothing to what is owed.
56. Nobody has said what happens to the open repairs of a flat when its tenant changes, so they stay open under the former tenant.
57. Nobody has said whether late interest or penalties are charged on overdue fees, so no interest or penalty is charged.
58. Nobody has said that a payment's amount must be above zero, so a payment of 0 or a negative amount is recorded.
59. Nobody has said a flat must have an owner, so a flat can be set to owner_id null, and then only the office can see its account.
60. Nobody has said a payment amount must be above zero, so a payment of 0 is recorded.
61. Nobody has said how far back a payment's date may go, so a payment dated 1990-01-01 is recorded.
62. Nobody has said an owner_id must belong to a person with role owner, so a tenant can be set as the owner of a flat.
63. Nobody has said how far back a payment's date can go, so a payment dated 1990-01-01 is accepted.
64. Nobody has said that the same payment cannot be recorded twice, so a payment sent twice is recorded twice.
65. Nobody has said a tenant_id must belong to a person with role tenant, so an owner can be set as the tenant of a flat.
66. Nobody has said a payment cannot be recorded twice, so the same transfer entered twice counts twice.
67. Nobody has said which fee a payment covers first, so it covers the oldest unpaid fee first.
68. Nobody has said the shares of a building must add up to 1000, so a building whose shares add up to 900 is accepted and each flat is charged on its own share.
69. Nobody has said a cancelled payment cannot be cancelled again, so cancelling it again returns it as cancelled with no further effect.
70. Nobody has said that a payment can be cancelled only once, so cancelling the same payment twice answers 200 both times.
71. Nobody has said a share must be above zero, so a flat with a share of 0 is accepted and is charged no fees.
72. Nobody has said unused credit can be paid back, so credit can never leave the account.
73. Nobody has said who pays for a repair inside a flat, so its cost_minor is recorded and no account changes.
74. Nobody has said flat names must be unique in a building, so two flats in one building can both be called 2B.
75. Nobody has said whether the cost of a done repair is charged to the flat, so the cost is charged to no account.
76. Nobody has said how the cost of a shared repair reaches the flats, so no flat is charged for it.
77. Nobody has said a building must have at least one flat, so a building can be created with an empty list of flats.
78. Nobody has said cost_minor is required for done, so the office can mark a repair done with cost_minor null.
79. Nobody has said that a cost must be above zero, so a cost of 0 or a negative cost is recorded.
80. Nobody has said a person can be changed or removed, so a wrong name or role stays as it was entered.
81. Nobody has said a done repair is final, so the office can set a done repair to any other status.
82. Nobody has said that a repair marked done needs a cost, so a repair moved to done without cost_minor has cost_minor null.
83. Nobody has said an api_key expires or can be replaced, so a key that leaks works for ever.
84. Nobody has said how long an asked repair may wait, so an asked repair stays asked as long as the office does nothing.
85. Nobody has said that accepting or finishing a repair needs a note, so a repair accepted without a note shows note null.
86. Nobody has said a budget total must be above zero, so a total of 0 is accepted and charges no fees.
87. Nobody has said a repair text must not be empty, so a repair with an empty text is created.
88. Nobody has said that rejected repairs are final, so the office can move a rejected repair to accepted.
89. Nobody has said a budget can be corrected, so a wrong total stays, because a second budget for the same year is refused.
90. Nobody has said a vote may not be opened while another is open in the same building, so two votes can be open at the same time.
91. Nobody has said that a repair's text must be given, so a repair with empty text is accepted.
92. Nobody has said a vote can be cancelled or ended before its closes_at, so a vote opened by mistake runs to its end.
93. Nobody has said a vote question must not be empty, so a vote with an empty question is opened.
94. Nobody has said that a repair cannot be corrected, and there is no endpoint for it, so a repair asked for with the wrong place keeps that place.
95. Nobody has said only one vote may be open in a building, so two votes can be open at the same time in one building.
96. Nobody has said a vote needs a minimum length, so a vote whose closes_at is one second ahead opens and closes at once.
97. Nobody has said that repairs have priority, so an urgent leak waits in the same list as a squeaky door.
98. Nobody has said how many owners must vote, so a vote with one yes ballot and no no ballots passes.
99. Nobody has said an owner may vote only once, so an owner who sends yes and then no has both ballots counted.
100. Nobody has said how many repairs one GET returns, so GET /repairs returns every repair the caller sees, with no pages.
101. Nobody has said a vote counts by share, so one ballot counts as one vote, whatever the shares of the flats the owner has.
102. Nobody has said votes count by share, so each ballot counts as one vote whatever the share of the flat.
103. Nobody has said that a vote question must have text, so a vote with an empty question is opened.
104. Nobody has said an owner may vote only once, so a second ballot from the same owner is added to the count.
105. Nobody has said how many owners must vote, so a vote is decided by a single yes ballot.
106. Nobody has said that a vote must last some minimum time, so a vote closing one second after it opens is accepted.
107. Nobody has said a vote needs a question, so a vote with an empty question is opened.
108. Nobody has said ballots are refused after closes_at, so a ballot sent after the vote closes is counted.
109. Nobody has said that a vote can be closed early, and there is no endpoint for it, so an open vote runs to closes_at even when every owner has voted.
110. Nobody has said owners are told when a vote opens or closes, so the service sends no notice to owners about a vote.
111. Nobody has said whether a ballot counts once per owner, per flat or by share, so an owner with three flats adds one vote.
112. Nobody has said anyone is told when a repair changes status, so the service sends no notice when a repair is accepted, rejected or done.
113. Nobody has said that an owner may vote only once, so a second ballot from the same owner is added to the totals.
114. Nobody has said a reminder is sent for a fee that is due, so a flat learns that it owes only by looking at its account.
115. Nobody has said that changes need a record, so the service keeps no history of owner, tenant, budget or repair changes.
