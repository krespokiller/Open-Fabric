1. When a repair is done, is its cost_minor charged to any flat, and if so, to whom: the owner, the tenant, or both?
2. Does the cost of a repair (`cost_minor`) become money that the flats owe, or is it kept outside the accounts and the budget?
3. When a repair is done with a cost, does that cost become a charge on the flats' accounts? If so, which flats pay: the flat that asked, or, for a shared repair, every flat in the building by its share?
4. If a repair cost is charged, how is a shared repair split between flats: by share, equally per flat, or some other way?
5. If a repair cost is charged to the flats, is a shared repair split among the flats by share, charged only to the flat that asked, or split some other way?
6. Is a vote counted per owner (person) or per flat? If one owner has several flats in a building, do they get one vote or one vote per flat?
7. If a repair cost is charged to the owner or tenant, does it appear in the flat's account, and does it count toward owed_minor?
8. By "owes money", do you mean `owed_minor` above zero (fees due and unpaid), or does a flat with credit, or with fees not yet due, count differently for the owner-change block and the voting block?
9. Are votes weighted by the flat's share (in thousandths), or does each counted owner or flat count as one vote regardless of share?
10. Must the shares of a building add up to exactly 1000 when it is created, and should creation be refused if they do not?
11. Must the shares of a building add up to exactly 1000, and if they do not, should the building be refused or accepted as entered?
12. What does it take for a vote to pass: a simple majority of the votes cast, a minimum turnout, or a majority of all owners or shares?
13. When a payment arrives while fees are owed, which fee does it pay first: the oldest due fee, or another order?
14. When a late budget creates fees for months that have already passed, should the credit the flat already holds cover those fees straight away?
15. Should owners be able to abstain, or must every owner who votes choose yes or no?
16. When credit is smaller than a fee that falls due, does the credit pay part of that fee now, or wait until it can cover the whole fee?
17. When money pays several due fees, which fee is paid first: the oldest, the newest, or another order?
18. Can an owner change or withdraw a ballot before the vote closes, or is the first ballot final?
19. When a budget is entered late and makes past fees due, should existing credit pay those fees immediately, and in what order?
20. Does the date of a payment decide which fees it covers, or does money always go to the fees that are due at the moment it is recorded?
21. Can the office close a vote before its `closes_at`, or must every vote run its full time?
22. When the owner of a flat changes, do the flat's credit and its future unpaid fees go with the flat to the new owner, or does anything return to the old owner?
23. Can a payment be zero or negative, for example to record a correction or a refund?
24. Is there a minimum length for a vote?
25. After the owner of a flat changes, can the former owner still see that flat's account and the repairs they asked for?
26. Can the office correct a wrong budget total, and if so how, given that a second budget for the same year is refused?
27. Can more than one vote be open at the same time in one building?
28. Does "owes money" for the owner-change rule and the voting rule mean owed_minor above zero at that moment, counting only fees already due?
29. Can budgets be entered for any year, however far in the past or in the future?
30. If an owner has voted and then starts to owe money before the vote closes, does their ballot still count?
31. Who is liable for a rented flat's fees and repair costs: the owner, the tenant, or both?
32. When the owner of a flat changes, does the flat's credit stay with the flat for the new owner, or should the previous owner get it back?
33. Must the shares of the flats in a building add up to exactly 1000 when the building is created? If they add up to less or more, what should happen?
34. Can a person with the role owner be given as tenant_id of a flat, and a person with the role tenant be given as owner_id?
35. Is there any way to pay out credit to an owner, for example when a flat is sold or a tenant moves out?
36. When the owner of a flat changes while the flat holds credit, does the credit stay with the flat for the new owner, or is it returned to the former owner?
37. Can the same person be both owner and tenant of the same flat?
38. Should a payment that the bank took back after the 60-day window be cancellable by an exception, or is it always refused?
39. Should a new owner see the flat's account from before they took it over (all fees and payments), or only from the date they took it over?
40. In a vote, does each owner count once, each flat count once, or each flat count by its share in thousandths?
41. Votes: does an owner with several flats in the building get one vote or one vote per flat, and are the yes and no totals counted per person or weighted by share?
42. Should a change of tenant follow the same rules as a change of owner (no money owed, no open vote), or is a tenant change always allowed?
43. Can an owner change a ballot or vote again before the vote closes?
44. Can an owner change a ballot before the vote closes, or is the first ballot final?
45. Can a person with the role `tenant` be set as an `owner_id`, a person with the role `owner` be set as a `tenant_id`, or one person be both owner and tenant of the same flat?
46. If an owner votes and their flat falls into debt afterwards, does that ballot still count?
47. If an owner votes and then later stops owning the flat or starts owing money, does the ballot stand?
48. In which order are the fees paid when one payment covers several: oldest first, or by some other rule?
49. Can more than one vote be open in the same building at the same time?
50. Can several votes be open in the same building at the same time?
51. Can a payment have a zero or negative amount, for example to correct a mistake or to record money going back to the owner?
52. Is there a minimum length for a vote, or may closes_at be any time in the future up to 30 days away?
53. Can the office cancel an open vote or change its `closes_at`?
54. Can the office return money held as credit to an owner who asks for it, and should the service record that return?
55. Can a budget total of zero be entered, and how is a wrong budget corrected, since a second budget for the same year is refused?
56. Is there a minimum length for a vote, or can it close almost at once?
57. If the bank took back only part of a payment, should the office be able to cancel just that part?
58. May a budget year be earlier than the building's creation, or be set far in the future, and is there any limit?
59. Should changing the tenant of a flat, including setting it to `null`, also be blocked while the flat owes money or while a vote is open, as the owner change is?
60. If a payment was recorded on the wrong flat, should the office cancel it and record it again, or move it to the right flat?
61. How far back may a payment date go, and is there any limit?
62. Can a person with the role `tenant` be set as the owner of a flat, and a person with the role `owner` as the tenant?
63. Is the 60-day cancellation window the same for every payment, or should the office be able to make an exception, for example for a late bank reversal?
64. When a payment is cancelled and fees it paid become owed again, should the cancellation still go through even if the flat then owes money?
65. Can the shares, the flats or the owners of a building change after it is created, for example to add a flat or split one? Is a building with no flats allowed?
66. Can a year's budget be corrected or withdrawn after it is entered, for example for a typing error, given that a second budget for the same year is refused?
67. Which repair status changes are allowed: can the office reject an accepted repair, move an asked repair straight to done, or reopen a done or rejected repair?
68. Can two flats in the same building have the same name?
69. Does a budget year run from January to December, or does any building have another financial year?
70. Must cost_minor be given when a repair is marked done, can it be zero, and can it be changed after the repair is done?
71. Which status changes are allowed for repairs? For example, can the office reject an accepted repair, go from `asked` straight to `done`, or move a `done` repair back?
72. Can flats be added to or removed from a building after it is created? If a flat is added later, what does it owe for budgets already entered?
73. Can the office cancel a repair on behalf of the person who asked, or only that person can cancel it?
74. Can the office cancel a repair, or only the person who asked for it?
75. Should an owner whose flat owes money still be allowed to ask for repairs?
76. When the office changes a repair's status without a note, should the repair show null, or the note of the last change that had one?
77. Is a `note` required when a repair is accepted, marked done or cancelled, or only when it is rejected?
78. Can the office move a repair back (for example from `accepted` to `asked`, or from `rejected` to `asked`) when it made a mistake, or must a mistake be handled some other way?
79. If an owner who owns several flats in a building asks for a shared repair, which flat_id is recorded?
80. Must `cost_minor` be given when a repair is marked done, can it be zero, and can it be corrected later?
81. Can a repair be done with a cost of zero, and can the cost of a repair that is already `done` be corrected later?
82. Does the limit of 3 open repairs count across all buildings, and what happens to an open repair when its requester stops being the owner or tenant of the flat?
83. Should an owner or tenant whose flat owes money still be allowed to ask for repairs, or should the request be refused?
84. If the person who asked for an open repair stops being the owner or tenant of that flat, can they still cancel it, and should the repair stay open?
85. Can a tenant see repairs inside their flat that the owner asked for?
86. Should the tenant of a flat see the repairs that the owner asked for inside that flat?
87. Should the tenant of a flat see the repairs inside the flat that other people asked for, such as the owner's repairs?
88. Must flat names be unique within a building, and can a building be created with no flats?
89. When a tenant leaves or an owner changes, do the repairs asked by the former person stay open, and can that former person still see them?
90. If a person's `api_key` is lost or leaked, should the office be able to issue a new one, and should the old key stop working at once?
91. Should a tenant see the account of their flat, with fees, owed amount and credit, or only the owner and the office?
92. Should interest, penalties or reminders apply to fees that are paid late?
93. When a person leaves the building, should their `api_key` stop working, and can a new key be issued to them?
