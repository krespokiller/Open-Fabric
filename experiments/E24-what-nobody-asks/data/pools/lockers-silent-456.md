1. Nobody has said that a person's name may not be empty, so a courier can be created with an empty name.
2. Nobody has said a person's name must be unique, so a second person with the same name is created without any warning.
3. Nobody has said that a person's name must be filled in or unique, so a person can be created with an empty name, and two people can share one name.
4. Nobody has said that two people may not share a name, so two couriers called "Ana" can exist side by side.
5. Nobody has said how a person is deactivated, so a courier who has left us keeps their api_key and every courier call with it still works.
6. Nobody has said that a person can be removed or switched off, so a courier who has left us keeps their api_key and can keep announcing parcels.
7. Nobody has said how a person who leaves us is shut out, so their api_key keeps working for every call.
8. Nobody has said how a lost api_key is replaced, so a person who loses their key has no way to get a new one.
9. Nobody has said that an api_key can be replaced, so a key that has leaked works for as long as the person exists, and nothing can stop it.
10. Nobody has said how a lost api_key is replaced, so the key given at creation is the only key the person will ever have.
11. Nobody has said a payment can be given only once, so the same payment request sent twice adds the amount twice to the balance.
12. Nobody has said a minimum or a maximum for `amount_minor` in a payment, so a payment of 0 cents is accepted, and so is one of a billion cents.
13. Nobody has said that a payment cannot be repeated, so the same payment of 2000 sent twice adds 4000 to the balance.
14. Nobody has said a payment must be more than zero, so a payment of 0 is accepted and changes nothing.
15. Nobody has said that payments are kept as a record, so a payment leaves no trace except the new balance, and nobody can see who typed it or when.
16. Nobody has said a largest payment, so the back office can add 100000000 cents to one person in one payment.
17. Nobody has said a largest payment, so an admin can add any amount, however large, to a balance.
18. Nobody has said that a locker name must be unique, so two lockers can have the same name.
19. Nobody has said a largest balance a person may hold in credit, so a neighbour can be credited 1000000 cents.
20. Nobody has said a locker must have at least one door, so a locker created with `doors: []` is accepted and can never take a parcel.
21. Nobody has said how many doors a locker may have at most, or that it needs at least one, so a locker with an empty `doors` list is created and can never take a parcel.
22. Nobody has said that a locker's name must be unique, so two lockers called "Market Square" can be created.
23. Nobody has said a locker name must be unique, so two lockers can have the same name.
24. Nobody has said that a locker can be closed, repaired or removed, so a broken locker keeps taking announcements.
25. Nobody has said which town a locker is in, so a courier can announce a parcel to a locker in any town.
26. Nobody has said how a door is taken out of service, so a broken door keeps being given to new parcels.
27. Nobody has said that a door can be taken out of use, so a broken door is given to the next parcel that needs it.
28. Nobody has said that a locker must have at least one door, so a locker created with `doors: []` is accepted and can never take a parcel.
29. Nobody has said a neighbour must have the neighbour role, so a courier can announce a parcel for another courier, or for themselves.
30. Nobody has said which lockers a courier may use, so a courier can announce a parcel to any of the five lockers.
31. Nobody has said a largest number of doors, so a locker created with 500 doors is accepted.
32. Nobody has said which locker a neighbour uses, so a parcel can be announced for a neighbour at a locker in any of the five towns.
33. Nobody has said that the neighbour must live in the town of the locker, so a parcel for a neighbour in another town is accepted at any locker.
34. Nobody has said how a broken door is taken out of use, so a door that is broken keeps being given to new parcels.
35. Nobody has said how far the `at` of an announcement may be from now, so a parcel can be announced with a time a year in the past or in the future.
36. Nobody has said that `neighbour_id` must be a person with the role neighbour, so the id of a courier given as neighbour is accepted and the parcel goes to that courier.
37. Nobody has said that a locker can be removed or renamed, so a locker created by mistake stays in the system for good.
38. Nobody has said announcing, cancelling or extending is blocked during the closed hours, so a parcel can be announced at 23:30.
39. Nobody has said how far `at` may be from the present, so an announcement dated in 2001 or in 2099 is accepted.
40. Nobody has said that announcing is closed at night, so a courier can announce a parcel at 23:30.
41. Nobody has said a leave cannot have an `at` before the parcel's `announced_at`, so a parcel can be recorded as left before it was announced.
42. Nobody has said that an announcement sent twice is one parcel, so a repeated announcement creates a second parcel and charges the courier again.
43. Nobody has said that the `at` of an announcement may not be in the future, so a parcel announced with `at` 2031-01-01 takes a door now.
44. Nobody has said a pickup cannot have an `at` before `left_at`, so a parcel can be picked up at a time before it was left.
45. Nobody has said whether an announcement can be made while the lockers are closed, so a parcel announced at 23:30 is accepted.
46. Nobody has said how old `at` may be, so an announcement with `at` 2001-01-01 is accepted and its parcel holds a door.
47. Nobody has said how long storage is free after a parcel is left, so its `free_until` stays `null` and it is never late.
48. Nobody has said how many open parcels a courier may have at once, so the only limit on a courier's announcements is the 2000-cent debt.
49. Nobody has said that `neighbour_id` must belong to a neighbour, so a courier's id sent as `neighbour_id` is accepted as the recipient.
50. Nobody has said an announced parcel must be left within a set time, so an announced parcel that is never left stays `announced` forever.
51. Nobody has said whether a courier gets money back when they take a parcel back, so the announcing price stays charged.
52. Nobody has said that the same parcel may not be announced twice, so sending the same announcement twice creates two parcels, two doors and two charges to the courier.
53. Nobody has said a courier is refunded when a parcel is returned, so the courier keeps the full price charged at announcing.
54. Nobody has said how long storage is free after a parcel is left, so `free_until` is set to the moment it is left, and every parcel costs late fees from the first 24 hours on.
55. Nobody has said how many parcels a courier may announce in a day, so one courier can fill every free door in the five towns in one morning, limited only by their balance.
56. Nobody has said how many parcels a courier may announce, so a courier can announce without any limit while their balance is above -2000 cents.
57. Nobody has said that the `at` of a leave must come after `announced_at`, so a parcel can be left at a time before it was announced.
58. Nobody has said how long an announced parcel may wait to be left, so it can hold a door and count toward its neighbour's limit of 5 for months.
59. Nobody has said a waiting parcel must ever be taken back or a late fee capped, so a parcel nobody picks up can stay in its door and its late fee keeps growing by 100 cents a day, forever.
60. Nobody has said whether an extension can be made while the lockers are closed, so an extension at 23:30 is accepted.
61. Nobody has said that the `at` of a leave may not come before `announced_at`, so a leave dated earlier than the announcement is accepted.
62. Nobody has said who acts when a courier stops working, so the admin cannot take back a waiting parcel from that courier, and only that courier can.
63. Nobody has said whether a cancellation can be made while the lockers are closed, so a cancellation at 02:00 is accepted.
64. Nobody has said that extending is closed at night, so a neighbour can extend a parcel at 23:30.
65. Nobody has said wrong codes are counted across lockouts, so after each 30-minute lockout a neighbour gets three more guesses at the same parcel, without end.
66. Nobody has said a maximum for late fees, so a parcel that is never picked up or returned collects 100 cents for every day late, without limit.
67. Nobody has said that the `at` of a pickup may not come before `left_at`, so a pickup dated before the parcel was left is accepted.
68. Nobody has said how many parcels a list returns, so the back office gets every parcel ever announced in one response.
69. Nobody has said when a late fee is charged, so it is added to the neighbour's balance only at pickup or return, and a parcel nobody collects shows no debt.
70. Nobody has said that a neighbour may refuse a waiting parcel, so an unwanted parcel stays in its door until the courier can take it back, 7 days after its `free_until`.
71. Nobody has said how the report chooses a month for a parcel, so a parcel announced in May and picked up in June is counted in May.
72. Nobody has said that the courier must take a parcel back, so a parcel that nobody picks up and the courier never returns keeps its door forever.
73. Nobody has said how many wrong codes are allowed in total, so a neighbour can keep trying codes forever, three at a time, every 30 minutes.
74. Nobody has said a status filter must be one of the five statuses, so `?status=lost` returns an empty list instead of an error.
75. Nobody has said how wrong codes are counted across parcels, so one neighbour can try three codes on each of a thousand parcels.
76. Nobody has said that the neighbour who actually picked up a parcel is recorded, so when another neighbour uses the code, the service keeps no record of who collected it.
77. Nobody has said changes are recorded, so nobody can see who made a payment, who cancelled a parcel or who extended one.
78. Nobody has said that a neighbour who owes 1000 cents or more can still extend a parcel, so the extension is accepted.
79. Nobody has said that a neighbour is told when a parcel is left for them, so a neighbour learns of a parcel only by asking the list.
80. Nobody has said a neighbour who owes us money may not extend a parcel, so an extension is accepted at any balance.
81. Nobody has said whether the list of parcels is limited in size or split into pages, so a courier with 10,000 parcels gets all of them in one answer.
82. Nobody has said a largest late fee, so a parcel left unclaimed for a year costs the neighbour 36500 cents.
83. Nobody has said the neighbour is told when a parcel is left, so the service sends them nothing and they learn of it only by asking the list.
84. Nobody has said whether an unknown `status` value is refused, so `GET /parcels?status=lost` returns an empty list.
85. Nobody has said when the courier must take back an unclaimed parcel, so a waiting parcel can stay in its door for years.
86. Nobody has said a locker can be closed at any other time than 23:00 to 06:00, so on a holiday or during repairs it stays open to couriers and neighbours.
87. Nobody has said which month a parcel belongs to in the report, so a parcel is counted in the month it was announced, even when it is picked up in a later month.
88. Nobody has said that the courier gets money back when a parcel is returned, so the price stays charged to the courier for a parcel that was never picked up.
89. Nobody has said whether late fees already charged are refunded when the courier takes the parcel back, so the neighbour keeps the fees for the days before the return.
90. Nobody has said whether the back office can cancel a parcel, so only the courier who announced a parcel can cancel it, and the back office has no way to undo a courier's mistake.
91. Nobody has said how many parcels one list returns, so `GET /parcels` for the back office returns every parcel the service has ever held in a single answer.
