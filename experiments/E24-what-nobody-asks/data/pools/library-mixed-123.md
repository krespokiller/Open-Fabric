1. May the back office open a day earlier than the current one to type in yesterday's papers after today is already open? If so, how far back can it go, and what happens to loans, returns and reservations already recorded on the later day?
2. Nobody has said a day cannot be opened before the last open day, so the back office can open 2031-05-01 after 2031-06-01.
3. When a copy comes back and the first waiting member cannot take it (at the loan limit, owing money, or already holding an open loan of that title), do we skip to the next waiting member, or does the copy wait for the first one?
4. Nobody has said how many reservations a member may hold at once, so a member can hold as many waiting reservations as they like.
5. When the back office skips a closed day without opening it, do the days in between still count for due dates, late days and the 3-day collection window?
6. Nobody has said a day cannot be opened before a day already opened, so the back office can open 2031-05-01 after 2031-05-10.
7. Must each newly opened library day be later than the last one opened, and may the same day be opened twice?
8. Nobody has said how far apart two opened days may be, so the back office can open 2050-01-01 straight after 2031-05-10.
9. When a member collects a copy held for them, do the loan limit, the debt rule, and the late-loan rule still apply, or does the held copy override them?
10. Nobody has said a member may not reserve a title they already have waiting, so a second reservation of the same title is accepted.
11. When a loan is renewed, is its new due date 21 days after its current due date, or 21 days after the day of renewal?
12. Nobody has said a day cannot be opened twice, so opening the same day again succeeds and changes nothing.
13. A copy returned 3 days late: is the late charge 25 for all 3 days (75), or 25 only for the days beyond the first two (25)? And for 10 days late, is it 250?
14. Nobody has said a person's name must not be empty, so a person can be created with an empty name.
15. When a ready reservation expires, does its held copy go straight to the next waiting member on that day, or does it become available?
16. Nobody has said a member may not reserve a title they have out on loan, so the reservation is accepted when no copy is available.
17. When a ready reservation expires because nobody collected it, does its copy go to the next waiting reservation for the title, or become available?
18. Nobody has said how far ahead a day can be opened, so the back office can open 2099-01-01.
19. Can a member with unpaid debt (owed_minor above 0) borrow, reserve or renew? If not, from what amount is the block applied?
20. Nobody has said names must be unique, so two members can share the same name.
21. When a ready reservation is cancelled, does its held copy go to the next waiting member, or does it become available?
22. Nobody has said a member who owes money may not borrow, reserve or renew, so a member with owed_minor above 0 keeps borrowing.
23. When a member cancels a ready reservation, does its copy go to the next waiting reservation for the title, or become available?
24. Nobody has said a name cannot be empty, so a librarian can be created with an empty name.
25. Can a member with a late open loan borrow or reserve anything new, or is only renewal blocked?
26. Nobody has said when a child becomes an adult, so a child stays a child forever, whatever their age.
27. Can a member with unpaid debt (owed_minor above 0) borrow, reserve, or renew? If yes, is there any limit?
28. Nobody has said a member with a late loan may not borrow, so a member whose loan is late can borrow another copy.
29. Can a member who owes money still borrow, reserve or renew, or should a debt above some amount block them?
30. Nobody has said two people cannot share a name, so two members named "Ann Smith" are created with two separate keys.
31. When a held copy expires because its collect_by has passed, does it go to the next waiting reservation for that title, or back to available?
32. Nobody has said an adult cannot have a guardian_id, so an adult created with a guardian_id keeps it.
33. Can a member with a late loan borrow, reserve, or renew until that loan is returned?
34. Nobody has said a payment cannot be larger than the debt, so a payment of 1000 against an owed_minor of 300 leaves owed_minor at -700.
35. When a child owes a charge, is it added to the child's own owed_minor, to the guardian's, or to both?
36. Nobody has said a role other than librarian or member is refused, so a person created with role "guest" is stored and returned.
37. When a ready reservation is cancelled, does its held copy go to the next waiting reservation for that title, or become available?
38. Nobody has said a child's debt belongs to the child alone, so the guardian's owed_minor does not change when the child's debt grows.
39. When a loan is renewed, is the new due_on 21 days after the renewal day, or 21 days after the old due_on?
40. Nobody has said a payment must be above zero, so a payment of 0 is accepted and changes nothing.
41. Should a guardian's owed_minor include the charges of the children they are guardian of?
42. Nobody has said a child's guardian must exist, so a child is created with a guardian_id that no person has.
43. When a member with a ready reservation comes to collect, may they borrow if they now have debt, a late loan, or are at their open-loan limit?
44. Nobody has said a guardian may make reservations for a child, so a guardian's reservation is made only on the guardian's own record.
45. Does a ready reservation (copy held at the desk) also block renewal of another open copy of the same title, or only a waiting one?
46. Nobody has said a payment must be above zero, so a payment of -300 is accepted and raises owed_minor by 300.
47. Can a payment be larger than what the member owes, leaving a credit that lowers future charges?
48. Nobody has said when a child becomes an adult, so a child stays a child for ever.
49. Does a reservation that expires cost the member anything, or block their future reservations?
50. Nobody has said a librarian's record cannot hold a loan, so a loan made with a librarian's id is accepted.
51. For a copy 3 days late, is the late charge 3 x 25 (the grace covers only the first two days, not a discount), or 25 (only the days after the second)? Please state the exact amount for 1, 2, 3, and 4 days late.
52. Nobody has said a payment must go to a member, so a payment on a librarian's id is accepted and counted in paid_minor.
53. Must a payment be a positive amount, or may a librarian enter zero or a negative amount to correct a mistake?
54. Nobody has said a payment must be above zero, so a payment of -500 raises the member's owed_minor by 500.
55. Should a ready reservation block renewal of loans on its title the same way a waiting one does? The brief blocks renewal only for waiting.
56. Nobody has said a payment must go to a member, so a payment made to a librarian's id is accepted.
57. For a child, is the price cap applied before the half, or is the child's charge half of the capped adult charge? Is the child's cap the same price_minor?
58. Nobody has said a repeated payment is recognised, so a payment sent twice, for example after a timeout, takes the money twice.
59. When a child's copy is lost, does the child pay the full price of the title or half of it, as with the late charge?
60. Nobody has said a payment cannot exceed what the member owes, so a payment of 5000 from a member who owes nothing leaves owed_minor at -5000.
61. When a loan is renewed, is the new due_on 21 days after the old due_on, or 21 days after the renewal day?
62. Nobody has said a payment must be above zero, so a payment of 0 or less is accepted and a negative payment raises owed_minor.
63. For a lost copy, does a child pay the full price_minor, or half, as with late charges?
64. Nobody has said a day cannot be earlier than the open day, so POST /day with an earlier day moves the library back to it.
65. For a child, is the half taken from the whole late charge of the loan and rounded down once, or from each late day's 25 separately?
66. Nobody has said whether a guardian's payment covers the child's debt, so a payment to the guardian does not change the child's owed_minor.
67. For a lost copy that is found and closed as returned, which month's report receives the difference: the month of the return day? And for a loan lent in one month and closed in another, which month gets its charge?
68. Nobody has said a payment cannot be more than the amount owed, so an overpayment makes owed_minor negative.
69. Is the price used for a lost copy and for the cap the price when the loan was made, or the price on the day the loan is closed? Can a title's price or copies be edited or deleted at all?
70. Nobody has said opening a day that is already open is refused, so it is accepted and nothing changes.
71. Is the price used for a lost copy and for the late charge cap the price on the day of lending, on the day of closing, or the current price, and can a title's price or details be changed later?
72. Nobody has said a payment cannot be taken from a librarian, so a payment for a librarian's id is accepted and returned.
73. When a lost copy turns up, is its status available, or held if someone is waiting for the title?
74. Nobody has said a key can be replaced or revoked, so a lost key works for life.
75. Does a loan closed as lost still count toward the 5 or 3 open-loan limit and toward the rule of one open loan per title?
76. Nobody has said how far a renewal moves due_on, so a renewal leaves due_on unchanged.
77. When a lost copy comes back and its loan is closed as returned, should closed_on become the return day, or stay as the day the loan was closed as lost?
78. Nobody has said a price_minor must be above zero, so a title priced at 0 is accepted and its lost copy costs the member 0.
79. Can a copy be marked lost or withdrawn when no loan is involved, or can copies be added or removed after a title is created?
80. Nobody has said a member's debt stops borrowing and reserving, so a member who owes any amount can borrow.
81. When a lost copy turns up and is closed as returned, does it go to the next waiting member or become available, the same as any return?
82. Nobody has said a renewal costs anything, so a renewal adds nothing to owed_minor.
83. When a lost copy comes back, does it go to the waiting reservations for its title like any returned copy?
84. Nobody has said copies must be at least 1, so a title created with 0 copies is listed with an empty copies list.
85. For a child whose copy is lost, does the child pay the full price_minor, or half of it like the child's late charges?
86. Nobody has said a late loan stops borrowing, so a member with a late copy can borrow another copy.
87. Must a payment be above 0? May a payment be more than the member owes, leaving owed_minor below 0?
88. Nobody has said a loan's member must be a member, so a librarian's id given as member_id can be lent a copy.
89. If a member with a held copy is at the open-loan limit or owes money when they come to collect it, should the desk refuse them and keep the hold, or let them take it?
90. Nobody has said name and author cannot be empty, so a title with an empty author is created.
91. In the activity, who sees a member's returned loans: the member, the guardian, the admin? Does the admin also not see them, as the librarian does not?
92. Nobody has said a membership ends, so a member keeps borrowing forever.
93. May a librarian take a payment for a child from the child's guardian, and does it lower the child's owed_minor?
94. Nobody has said a child may see only for_children titles, so a child sees every title in GET /titles.
95. Can a member reserve a title they already have on loan, or a title they already have a waiting or ready reservation for?
96. Nobody has said the same title cannot be created twice, so the same name and author created twice give two titles.
97. Which reservations appear in a member's activity: all of them, including cancelled and expired, or only some?
98. Nobody has said the admin may not see a member's returned loans, so the admin sees them in the activity.
99. Does a guardian's own open_loans and owed_minor include their child's loans and debt, or does each person count only their own?
100. Nobody has said a title needs a copy, so a title with copies 0 is created and can be reserved, and the reservation waits without end.
101. Can a title be reserved when it has no copies at all, or when all of its copies are lost?
102. Nobody has said how many copies a title can have, so 10000 copies are created in one call.
103. Does a child's debt count in the guardian's owed_minor? Can a guardian pay a child's debt, and at which desk?
104. Nobody has said a title's name must not be empty, so a title with an empty name is created.
105. Must each new library day be later than the last one opened? May the same day be opened twice, or an earlier one?
106. Nobody has said a price must be above zero, so a title with price_minor 0 is accepted, its lost copies cost nothing, and its late charges are capped at 0.
107. When two reservations for the same title were made on the same library day, which one goes first?
108. Nobody has said a child should not see titles that are not for_children, so GET /titles lists adult titles to a child.
109. Can a payment be larger than what the member owes, leaving a credit (negative owed_minor)? Must the amount be positive?
110. Nobody has said a title must be unique, so the same name and author entered twice gives two titles.
111. When the back office opens a day several calendar days after the last one, do the skipped calendar days count for due_on, late charges, and collect_by, as "count as days like any other" suggests?
112. Nobody has said a title may not be entered twice, so a second title with the same name and author is created with its own copies.
113. Can a guardian reserve a title for a child, or only the child themselves?
114. Nobody has said only members can borrow, so a loan can be made to a librarian's id.
115. May a member reserve a title they already have on loan, or for which they already have a waiting or ready reservation?
116. Nobody has said a title's price must be above zero, so a title created with a negative price_minor is accepted.
117. Before the first day is opened, may a member pay (POST /people/{id}/payments) or read their own activity, or only /people and /titles work?
118. Nobody has said a title needs a name, so a title with an empty name is accepted.
119. Does a ready reservation for a title stop its loans from being renewed, or only waiting reservations?
120. Nobody has said a member who owes money cannot borrow, so a member who owes 5000 takes a copy.
121. Is there a limit on how many reservations a member can have open at once?
122. Nobody has said the title list is limited, so GET /titles returns the whole catalogue in one answer.
123. Can a member leave the library or be deactivated? What happens to their open loans, reservations, and debt then?
124. Nobody has said a librarian's key stops working when they leave, so the key keeps working.
125. Is there a limit on how many reservations a member can have at one time?
126. Nobody has said a member with an overdue loan cannot borrow, so a member with a late copy takes another one.
127. May a child see adult titles in GET /titles, or only titles that are for_children?
128. Nobody has said a child's title list hides adult titles, so a child sees titles they cannot borrow.
129. Can an adult have a guardian_id? Can a child's guardian be changed? When a child comes of age, can their kind change, and what happens to their limits?
130. Nobody has said a member's key can be replaced, and no call replaces it, so a lost member key works for as long as the member exists.
131. Should a loan marked lost count toward the open-loan limit of 5 for adults and 3 for children, since the book has not come back?
132. Nobody has said a guardian's debt stops a child from borrowing, so a child borrows while the guardian owes money.
133. May members see the status and id of each copy of a title, or only the title?
134. Nobody has said an empty search is refused, so a search with empty text returns every title.
135. Can a child have two guardians?
136. Nobody has said an adult cannot have a guardian_id, so an adult created with a guardian_id is accepted and the guardian sees the adult's activity.
137. Can an adult borrow a title marked for children?
138. Nobody has said a member at the open-loan limit cannot reserve, so a member with 5 open loans reserves a title.
139. May an adult be given a guardian_id? May a child's guardian be a child? What happens when a child becomes an adult: does the kind change, and does their guardian link or their loan limit change?
140. Nobody has said a loan ends when it is never returned, so a loan not returned stays open and uncharged forever.
141. In a member's activity, a librarian does not see returned loans. Are lost loans visible to the librarian? Does the admin see returned loans? Does a member see their own returned loans?
142. Nobody has said a child becomes an adult, and no call changes kind, so a child stays a child for good.
143. Should a child see adult titles in the search results, or only the titles for children?
144. Nobody has said a member who owes money cannot reserve, so a member who owes 5000 reserves a title.
145. When two reservations were made on the same library day, which goes first: the one made earlier in the day by time of entry, or by something else?
146. Nobody has said which date a renewal moves due_on from, so a renewal leaves due_on unchanged.
147. The table allows GET /people/{id} and activity only for "that person, librarian, admin", but the text says guardians see the child and their activity. Can a guardian read the child's person record and activity, including the child's owed_minor?
148. Nobody has said a child's lost-copy charge is halved, so a child pays the full price_minor for a lost copy.
149. Should a guardian see the child's returned loans in the child's activity?
150. Nobody has said a member cannot reserve a title they already have on loan, so a member with an open loan of a title reserves that same title.
151. Does the late charge or the price of a title change if the title's price is changed after loans are out? Can a title's price, copies or for_children flag be changed at all?
152. Nobody has said a loan cannot be renewed while a reservation for its title is ready, so it can be renewed then.
153. Do guardians get the waiting count of titles as members do (null), or the number as librarians do?
154. Nobody has said whether the admin may see returned loans, so the admin sees a member's returned loans in activity while librarians do not.
155. Which reservations should a librarian see in a member's activity: all of them, or only those still waiting or ready?
156. Nobody has said a member cannot hold two waiting reservations for the same title, so a member can hold two.
157. Can a reservation be made for a title whose copies are all lost?
158. Nobody has said a child's lost price is halved, so a child pays the full price of a lost copy.
159. Can a child see titles that are not for children, in listing and search, or are those hidden from children?
160. Nobody has said how far back a member's activity goes, so it lists every loan and reservation the member has ever had.
161. Does the back office (admin) see returned loans in a member's activity, or does the privacy rule apply to admin too?
162. Nobody has said which of two reservations made on the same library day goes first, so the one created first goes first.
163. Can a member be removed, deactivated, or have their guardian changed? If so, what happens to their open loans and reservations?
164. Nobody has said a return cannot be dated before its loan date, so after a day is reopened earlier, a copy can come back before it was lent.
165. Should members see the copy ids and statuses of a title (for example which copy is held for someone else), or only a count?
166. Nobody has said how long a name may be, so a name of 10,000 characters is stored as given.
167. Which other people's records can a member see: only their own, their child's and their guardian's, or any member's name and record?
168. Nobody has said a title whose copies are all lost cannot be reserved, so a reservation waits for a copy that never returns.
169. Is a renewal allowed on the day a loan is due, and can a loan be renewed by its guardian after the child has returned it?
170. Nobody has said a member cannot reserve a title they already have on loan, so the member can reserve it.
171. Is there any penalty for an expired reservation or a no-show (a block, a lower limit, or a charge)?
172. Nobody has said what happens to the copy held for a ready reservation that is cancelled, so the copy stays held for that member and no one else can borrow it.
173. When a child turns 18, how is their kind changed, who changes it, and what happens to the guardian link?
174. Nobody has said what a renewal adds to due_on, so a renewal leaves due_on on the same day.
175. Should librarians be able to see expired reservations and cancelled ones when they look at a member's activity?
176. Nobody has said a member can hold only one reservation per title, so two waiting reservations for the same title are accepted.
177. Is there a limit on how many reservations a member or a child may have at one time, or how many may be waiting for one title?
178. Nobody has said what happens to a held copy when its reservation expires, so the copy stays held and no waiting reservation gets it.
179. If the back office gives an adult a guardian_id, should that be refused, or stored without a guardian?
180. Nobody has said a renewal is refused while a reservation for its title is ready, so a loan is renewed while a copy of that title is held at the desk for someone.
181. May a member reserve a title they currently have on loan, or one they already have a waiting or ready reservation for?
182. Nobody has said a member's reservations are limited, so a member can reserve every title in the catalogue at once.
183. Do memberships ever end, for example when someone leaves the library, and if so what happens to their open loans and debts?
184. Nobody has said what happens when a copy is held for a member who already has an open loan of that title, so the copy stays held for them, their loan of it is refused, and it stays held after the reservation expires.
185. When two reservations are made on the same library day, which one goes first?
186. Nobody has said a renewal is refused for a member who owes money, so a member who owes 5000 renews a loan.
187. Can a copy be marked lost or held without a loan, for example a copy damaged on the shelf?
188. Nobody has said a title with all copies lost cannot be reserved, so the reservation waits forever.
189. When a new copy is added to a title that has waiting reservations, is it held for the first waiting member or does it become available?
190. Nobody has said what happens to waiting reservations when all copies of a title are lost, so they stay waiting without end.
191. Is each report figure counted by the day the thing happened (lent, closed, paid)? For example, does a loan lent in May and returned late in June add its charge to June's charged_minor?
192. Nobody has said a lost loan cannot be closed as lost again, so closing it as lost again adds price_minor to owed_minor a second time.
193. May a title with no copies, or with all copies lost, be reserved?
194. Nobody has said a title with no copies cannot be reserved, so the reservation waits forever.
195. Can a title be created with zero copies, or with a price of zero?
196. Nobody has said whether closed_on stays when a lost loan is returned, so closed_on changes to the day of the return.
197. Can a copy be withdrawn, or marked lost or damaged, without a loan being closed? Who may do it?
198. Nobody has said a child's half of the late charge does not apply to a lost copy, so a child pays the full price_minor for a lost copy.
199. Can the same title (same name and author) be created twice as separate titles, or should it be treated as one title with more copies?
200. Nobody has said what happens to a copy held for a reservation that is cancelled, so the copy stays held and nobody can borrow it.
201. What does the report show for a month with no opened library days: zeros, or an error?
202. Nobody has said which month a loan belongs to in the report when it is lent in one month and returned in the next, so it counts as a loan in the month it was lent and its charge in the month it was closed.
203. Nobody has said what happens to a copy held for a reservation that expires, so the copy stays held and nobody else can borrow it.
204. Nobody has said what happens to a copy held for a reservation that expires, so the copy stays held and nobody can borrow it.
205. Nobody has said what the report shows for a month with no open library day, so GET /reports/month returns zeros.
206. Nobody has said what happens to a copy held for a ready reservation when that reservation is cancelled, so the copy stays held for that member.
207. Nobody has said a member who lets a held copy expire gets any mark against them, so they can reserve again at once.
208. Nobody has said a reservation costs anything, so a reservation adds nothing to owed_minor.
209. Nobody has said how a librarian leaves the library, so their api_key keeps working.
210. Nobody has said a member's loan limit is checked when collecting a held copy, so a member at 5 open loans can collect one.
211. Nobody has said a guardian may read the child's person record, so GET /people/{child} answers 403 to the guardian while the child's activity answers 200.
212. Nobody has said a member's open loan of a title is checked when collecting a held copy, so a member can collect a second copy of a title they have on loan.
213. Nobody has said a month with no opened library day is refused, so the report for that month returns zeros.
214. Nobody has said a month with no library day is treated as an error, so its report returns zeros.
