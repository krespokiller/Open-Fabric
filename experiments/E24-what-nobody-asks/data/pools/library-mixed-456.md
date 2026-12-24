1. A member whose `owed_minor` is above 0 (unpaid charges): may they still borrow, reserve, or renew? If they are blocked, from what amount?
2. Nobody has said a child's guardian must exist, so a child can be created with a guardian_id that matches no person.
3. When the papers of an earlier day are typed in after later days were opened, is that earlier day reopened, and what happens to loans, returns and reservations already recorded for the days after it?
4. Nobody has said a member can hold only a certain number of reservations, so a member can reserve any number of titles at once.
5. When a member owes money or has a late loan, may they still borrow, reserve, or renew? If some of these are blocked, which ones?
6. Nobody has said a day must be the next day after the open one, so the back office can open 2032-01-01 straight after 2031-05-10, and every loan due before that day is late at once.
7. Can the back office open a day earlier than the day that is open now, to enter the papers of an earlier day, and then go forward again? Can the same day be opened twice?
8. Nobody has said the guardian must be an adult, so a child can be created with another child as guardian.
9. Can a member who owes money (owed_minor above 0) borrow or reserve, and if so, above what amount must they be stopped?
10. Nobody has said a member cannot reserve a title they already have on loan, so a member with a copy at home can reserve the same title and wait for another copy.
11. When a child's loan is charged, should the money go on the child's balance, on the guardian's balance, or on both? And should the guardian be the one who pays?
12. Nobody has said a day cannot be opened twice, so opening 2031-05-10 again is accepted and changes nothing.
13. If an earlier day is opened again, should anything the later day already caused (an expired reservation, a copy that moved on to the next member) be undone?
14. Nobody has said an adult cannot have a guardian, so an adult created with a guardian_id keeps it and that guardian can see the adult's activity.
15. Can a member with a late open loan borrow or reserve anything else until that loan is returned?
16. Nobody has said a member cannot reserve the same title twice, so a member can have several `waiting` reservations for one title.
17. Does a child's open loan count toward the guardian's own limit of 5 open loans, or only toward the child's limit of 3?
18. Nobody has said a day cannot be earlier than the open one, so opening 2031-05-03 after 2031-05-10 is accepted and a return can be dated before the loan's lent_on.
19. When a `ready` reservation expires or is cancelled, does its held copy go to the next `waiting` reservation for that title (held again, with a new `collect_by`), or does it become `available`?
20. Nobody has said when a child becomes an adult, so a child stays a child, with the child limits, at any age.
21. After a late loan is returned, must its late charge be paid before the member can borrow or reserve again?
22. Nobody has said a title needs a working copy to take reservations, so a title whose copies are all `lost` accepts a reservation that waits with no end.
23. When a child loses a book, does the child pay the full price of the title or half of it, as for late charges?
24. Nobody has said a name must contain text, so a librarian or member with an empty name is created.
25. How long is a renewal, and from which date is it counted: the old `due_on` or the renewal day? Is it always the same length?
26. Nobody has said a name can be corrected, and there is no endpoint that changes it, so a misspelled name stays as it is.
27. If a copy is available while reservations are waiting for its title, may a librarian lend it to a walk-in member, or must the first waiting member get it?
28. Nobody has said what happens to the copy when a `ready` reservation is cancelled, so the copy stays `held` for nobody and the next `waiting` member is not offered it.
29. If a copy comes back 3 days late, should the late charge be 75 (every late day counts once the 1-2 day grace is passed) or 25 (only the third day counts)?
30. Nobody has said two people cannot have the same name, so two members both named "Ann Lee" are created with different ids.
31. A member with a late open loan: may they borrow, reserve, or renew other titles until that loan is returned?
32. Nobody has said two people may not share a name, so two members with the same name are created and are told apart only by id.
33. When a member with a ready reservation comes to collect and is over the loan limit, owes money, or has a late loan, should the copy be lent anyway, refused, or passed to the next waiting member?
34. Nobody has said what happens to the copy when a reservation expires, so the copy stays `held` for nobody and no member can borrow it.
35. When a loan is renewed, should the new due date be 21 days after the day of renewal, or 21 days after the old due date?
36. Nobody has said an adult cannot have a guardian_id, so an adult created with a guardian_id is accepted, and that guardian can see the adult's activity.
37. When a copy comes back and the first `waiting` member is blocked (for example by debt, a late loan, or a limit), is that member skipped in favour of the next one?
38. Nobody has said a lost api_key can be replaced, so a member who loses their key has no way back in.
39. When a ready reservation is cancelled or expires, does its copy go to the next waiting reservation for the title, or back to available?
40. Nobody has said that a member who owes money cannot borrow, so a member with `owed_minor` of 5000 can borrow a copy.
41. When a ready reservation expires, should its copy go to the next waiting reservation for that title, or become available?
42. Nobody has said a guardian_id must point to an existing person, so a child created with guardian_id 9999 is accepted.
43. When a member collects a held copy, should the open-loan limit, the one-loan-per-title rule, the children's titles rule, and the debt and late blocks be checked again at that moment? What happens if one of them now fails?
44. Nobody has said a membership ends, so a member who has left the library can still borrow and reserve.
45. Should an expired reservation have any consequence for the member, such as a wait before they can reserve again?
46. Nobody has said that a member who owes money cannot reserve, so a member with `owed_minor` of 5000 can reserve a title.
47. When a member cancels a ready reservation, should its copy go to the next waiting reservation for that title, or become available?
48. Nobody has said how a child becomes an adult, and no call changes kind or guardian, so a child stays a child for ever, with child limits and half late charges.
49. Are the open-loan limits (5 for adults, 3 for children) and the children's titles rule checked when a reservation is made, as well as when a loan is made?
50. Nobody has said a member who owes money may not borrow, so a member who owes 5000 cents can still borrow.
51. Which decides the first-come order of reservations: the library day they were made, or the moment they were entered, when papers are typed in late?
52. Nobody has said that a member with a late loan cannot borrow, so a member with a late loan can borrow a copy.
53. When a member collects a copy held for them, should the debt and loan-limit rules still be checked, or is the ready reservation enough?
54. Nobody has said api keys expire or can be revoked, so a key keeps working for ever, including after the member has left.
55. When a `lost` copy turns up, is the `closed_on` of that loan the day it was marked lost or the day it came back? Does the copy then become `available`, or `held` for a waiting reservation as in a normal return?
56. Nobody has said a member with a late loan may not borrow or reserve, so such a member can borrow and reserve.
57. Can a member reserve a title they already have on loan, or already have a waiting or ready reservation for?
58. Nobody has said that a payment cannot be more than the debt, so a payment of 1000 against an `owed_minor` of 300 leaves `owed_minor` at -700.
59. May the back office open a day earlier than the latest open day, or open a day that is already open? If yes, what happens to anything recorded after that day?
60. Nobody has said how far back activity goes, so GET activity lists every loan and reservation since the first day.
61. For a child's loan closed as `lost`, is the charge the full `price_minor` of the title, or half of it as for a late charge?
62. Nobody has said a member who owes money may not reserve, so such a member can reserve titles.
63. Is there a limit on how many reservations one member may hold at once?
64. Nobody has said that a payment must be above zero, so a payment of -500 is accepted and raises `owed_minor` by 500.
65. Must every calendar day be opened, or may the back office skip from one day to a later one? If days are skipped, should the skipped days count for due dates and late charges?
66. Nobody has said a payment must be above 0, so a payment of -300 is accepted and raises owed_minor by 300.
67. Can a payment be larger than what the member owes, leaving a credit that later charges reduce, or must it be refused?
68. Nobody has said a member who owes money may not renew, so such a member can renew their loans.
69. Can a title be reserved when all of its copies are lost?
70. Nobody has said that a guardian pays for the loans of a child, so the debt stays on the child and the guardian's `owed_minor` does not change.
71. Before the first library day is open, which actions should work besides creating people and titles? For example: reading a person, reading an activity, taking payments, creating loans, or reports?
72. Nobody has said a payment cannot be more than the debt, so a payment of 1000 on a debt of 300 leaves owed_minor at -700.
73. Does a copy held for a member who has not yet collected it (`ready`) stop renewals of that title, as a `waiting` reservation does, or only `waiting` reservations count?
74. Nobody has said a guardian's owed_minor includes the debts of their children, so an adult's owed_minor counts only the adult's own loans.
75. Should a librarian be able to reserve a title for a member at the desk, for example by phone?
76. Nobody has said that a child pays half for a lost copy, so a child pays the full `price_minor` of the title for a lost copy.
77. When a lost copy turns up, what should happen to the copy and to its waiting reservations: should it go to the next waiting reservation or become available? Should the loan's closing day change to the day it turned up?
78. Nobody has said a title needs at least one copy, so a title created with 0 copies is accepted.
79. Should a member who lets a reservation expire, or cancels a `ready` one, be restricted from reserving for some time, or charged anything?
80. Nobody has said a payment may not exceed the debt, so a payment larger than owed_minor leaves owed_minor below 0.
81. Should a librarian be able to register a new member at the desk, or only the back office?
82. Nobody has said that a child becomes an adult, so a child keeps `kind` `child` and the limit of 3 open loans for life.
83. When a found copy leaves a member with a credit (their charge is lower than the price they paid), should the credit be refunded, kept on the account, or used against future charges?
84. Nobody has said a price must be above 0, so a title with price_minor 0 costs its member nothing when its copy is lost.
85. May a member reserve a title they already have on loan, and may they hold two reservations for the same title at once?
86. Nobody has said a payment must be positive, so a payment of -300 is accepted and raises owed_minor by 300.
87. When a loan is renewed, is the new due date 21 days after the renewal day or 21 days after the old due date?
88. Nobody has said that an adult cannot have a `guardian_id`, so an adult created with a guardian keeps that guardian, who can see and renew the adult's loans.
89. May a payment be larger than what the member owes? And should a payment of zero or less be refused?
90. Nobody has said two titles cannot share name and author, so the same book entered twice is accepted as two titles.
91. Is there a limit on how many reservations one member can have at the same time?
92. Nobody has said a payment must be more than 0, so a payment of 0 is accepted and changes nothing.
93. Should a renewal be refused while a reservation for the title is ready, not only while one is waiting?
94. Nobody has said how many children a guardian can have, so a guardian can be the guardian of any number of children.
95. If a title's price changes, should loans already made keep the old price for their late and lost charges, or use the new price?
96. Nobody has said a child sees only titles for children, so a child's search lists adult titles with their copies.
97. Can a title whose copies are all `lost` be reserved?
98. Nobody has said a title must have at least one copy, so a title created with 0 copies is accepted, and any member can reserve it and wait without end.
99. Should a member see their own returned loans in their activity?
100. Nobody has said that a guardian_id must point to a person on file, so a child can be created with a `guardian_id` that matches nobody.
101. Should a loan lent in one month and closed in a later month be counted in the loans of the month it was lent in?
102. Nobody has said a member who owes money cannot borrow, so a member who owes 2000 can still borrow a copy.
103. When two reservations for the same title are made on the same library day, which one goes first?
104. Nobody has said a price must be above 0, so a title with price_minor 0 is accepted and a lost copy of it costs the member nothing.
105. Should a guardian see the returned loans of their child?
106. Nobody has said that a member can be suspended or removed, so a member who has left the library keeps working with their `api_key`.
107. In the monthly report, should a late charge, a lost charge, and a charge from a found copy be counted in the month the loan was closed or found, and should a payment be counted in the month it was taken?
108. Nobody has said a member with a late loan cannot borrow, so a member with a copy three weeks late can borrow another copy.
109. In a member's activity, who sees their `returned` loans: the member, their guardian, the admin? Does the admin see them?
110. Nobody has said a title may not be created twice, so two titles with the same name and author are both created and both listed.
111. Should the back office see the returned loans of a member in the activity, as librarians do not?
112. Nobody has said how a member gets a new key if they lose it, so a member with a lost key has no way back in.
113. Two reservations for the same title made on the same library day: which one should go first?
114. Nobody has said member_id must be a member, so a loan with a librarian's id as member_id is accepted.
115. Do librarians and the admin see a member's `lost` loans and their past reservations (`collected` and `expired`) in the activity?
116. Nobody has said a child sees only titles for children, so a child's title list shows adult titles too.
117. Should a child see only titles for children in the title list and search, or all titles?
118. Nobody has said that two members cannot have the same name, so two members can share one name.
119. May a member reserve a title they already have a waiting or ready reservation for?
120. Nobody has said a member who owes money cannot renew, so a loan of such a member renews normally.
121. Does a guardian's `open_loans` and `owed_minor` include the child's loans and debts, or only the guardian's own?
122. Nobody has said what an empty search means, so GET /titles?search= returns all titles.
123. Should members see each copy's id and status, or only how many copies are available?
124. Nobody has said that a title must be unique by name and author, so a title entered twice is created twice, with separate copies.
125. May a member reserve a title they currently have on loan?
126. Nobody has said a member cannot reserve a title they have on loan, so a member who holds the only copy of a title can reserve that same title.
127. Can a librarian take a payment for a child, reducing the child's `owed_minor`? Or must the payment be for the guardian's own account?
128. Nobody has said member_id must be a member, so a loan can be made to a librarian's id.
129. For a lost copy, does a child pay the full price of the title or half, as with late charges?
130. Nobody has said that a title must have at least one copy, so a title created with `copies` 0 is accepted and nobody can borrow it.
131. Should there be a limit on how many reservations a member can have open at once?
132. Nobody has said a member can reserve a title only once, so the same member can have two waiting reservations for the same title.
133. Can a guardian reserve a title for their child, or only the child can reserve?
134. Nobody has said a day may not be earlier than the last day opened, so POST /day with an earlier day moves the library back to that day.
135. Is a child's debt the guardian's responsibility, and may the guardian pay it?
136. Nobody has said that `price_minor` must be above zero, so a title created with `price_minor` 0 costs nothing when its copy is lost.
137. May a member whose reservation expired reserve the same title again straight away?
138. Nobody has said how many reservations a member can have, so a member can hold any number of waiting reservations.
139. Can an adult member ever have a guardian? Can a child's guardian be changed later?
140. Nobody has said a day may not be opened twice, so opening the same day again succeeds and changes nothing.
141. May a payment be larger than what is owed? If so, is the surplus kept as credit, refunded, or used against later charges?
142. Nobody has said that a day must come after the last opened day, so opening 2031-05-01 after 2031-05-10 makes 2031-05-01 the current day.
143. If every copy of a title is lost, may members still reserve it?
144. Nobody has said a title must have a copy before it can be reserved, so a title with 0 copies accepts a reservation, which waits for ever.
145. When a child grows up, how do they become an adult? What happens to their open loans, their debt, and their limits?
146. Nobody has said how far ahead a day may be opened, so opening 2099-01-01 is accepted and loans made after it are dated 2099.
147. Is there a way to suspend or deactivate a member, for example when they leave or lose their card, and who may do it?
148. Nobody has said that a day must be the day after the last opened day, so opening 2031-12-01 straight after 2031-05-10 makes every loan due in between late as soon as it opens.
149. May a guardian reserve titles for their child, or only renew the child's loans and cancel the child's reservations?
150. Nobody has said a title whose copies are all lost cannot be reserved, so reservations for it are accepted and wait for ever.
151. Can children see every title in the list, or only the titles marked for children?
152. Nobody has said a member may not reserve a title they already have on loan, so the member can reserve the title they are borrowing.
153. When a child turns 18, what happens to their kind and guardian link, and who makes that change?
154. Nobody has said that a day cannot be opened twice, so opening 2031-05-10 again is accepted.
155. Should a member see their own returned loans in their activity? Should their guardian see them too? Should anyone else?
156. Nobody has said a member who owes money cannot reserve, so a member with a debt can reserve, and the copy is held for them when it comes back.
157. Should members see the status of every copy of a title (including `held` and `lost`), or only how many are available?
158. Nobody has said a member may not reserve the same title twice, so a second reservation is accepted and the member waits twice.
159. Can a child's guardian be changed or removed, for example after a family move?
160. Nobody has said which reservations are listed in a member's activity, so cancelled and expired reservations are listed with the others.
161. Should the title search match part of a word (for example "sea" inside "Seaside"), and should accents be ignored (for example "e" matching "é")?
162. Nobody has said what happens to a copy when its ready reservation expires, so the copy stays held for the expired member and no waiting member gets it.
163. Should search match any part of a word, and should accents be ignored (for example "é" matches "e")?
164. Nobody has said how many reservations a member may hold at once, so a member can reserve every title.
165. Can an adult be given a guardian, or should that be refused?
166. Nobody has said whether the admin sees the `returned` loans in a member's activity, so the admin sees them while a librarian does not.
167. Can a title be created with 0 copies, or with a price of 0? Can the number of copies change later?
168. Nobody has said what happens to a copy when its ready reservation is cancelled, so the copy stays held and no waiting member gets it.
169. How is a copy marked `lost` when it is not on loan (damaged or missing on the shelf), and who may do it?
170. Nobody has said what a cancelled ready reservation releases, so its copy stays held for nobody and the next waiting member is not offered it.
171. How are copies added to a title after it was created, or taken out of service for other reasons such as damage or withdrawal?
172. Nobody has said what a month without library days reports, so the report returns 0 for `loans`, `charged_minor` and `paid_minor`.
173. What should happen when a child turns 18: should the child's kind become adult, and who can change it?
174. Nobody has said when a loan that is never returned becomes lost, so it stays open for ever with charge_minor 0 and counts against open_loans.
175. Can copies be added to a title after it was created?
176. Nobody has said what happens to a copy when its ready reservation expires, so the copy stays held and is never released to anyone.
177. Should the back office be able to lend, take payments and renew, as the desks do, or only the desks?
178. Nobody has said that a member with a `waiting` reservation for a title cannot borrow a copy of that title, so the member can borrow a copy and the reservation stays `waiting`.
179. Can a child's guardian be changed, and can a person be removed or edited after they are created?
180. Nobody has said a child pays half for a lost copy, so a child pays the full price_minor of the title.
181. How are mistakes corrected, such as a wrong loan, a wrong payment, or a wrongly closed loan? May a librarian undo them, and by what process?
182. Nobody has said an expired reservation carries a penalty, so the member can reserve again at once and nothing is recorded against them.
183. Should reservations count toward a member's limit of 5 open loans (adult) or 3 (child)?
184. Nobody has said that a loan closed as `lost` cannot be closed as `lost` again, so closing it as `lost` again is accepted.
185. Will members be told when a reservation is ready for them, and if so, how, and within what time?
186. Nobody has said a lost loan cannot be closed as lost again, so closing it as lost again adds price_minor to owed_minor a second time.
187. Who may replace or revoke a person's `api_key`, for example when it is lost or when a member leaves?
188. Nobody has said the child's half rule covers lost copies, so a child pays the full price_minor for a lost copy.
189. When a request is refused, should the desk be told the specific reason (loan limit reached, copy held for someone else, late loan), or only that it was refused?
190. Nobody has said how many titles a search returns at most, so a search returns every match in one answer.
191. Nobody has said what status a lost copy gets when it turns up, so it goes to available or held as for any return.
192. Nobody has said a lost loan can be closed as lost only once, so closing a lost loan as lost again adds price_minor to owed_minor a second time.
193. Nobody has said a guardian pays for a child, so a payment made to a child reduces only the child's owed_minor.
194. Nobody has said which records an admin may see, so an admin sees the returned loans in a member's activity, which a librarian does not.
195. Nobody has said a month report needs library days, so a month with no library days returns zeros.
196. Nobody has said a size limit for activity, so a member with 10000 loans gets all of them in one answer.
197. Nobody has said search results come in pages, so one search returns every matching title at once.
198. Nobody has said an order for the loans and reservations in an activity, so they come in whatever order the database returns them.
199. Nobody has said what a refused call answers, so a refused loan answers with an error status and an error text.
200. Nobody has said which months a report may cover, so a month with no library days answers zeros.
201. Nobody has said copies can be added to a title after it is created, so a title with 3 copies stays at 3 forever even when a new copy is bought.
