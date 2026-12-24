1. Who pays for a repair once it is done: is its cost_minor charged to the flat's account, paid from the building budget, split among flats by share, or only recorded for information?
2. Nobody has said how long a person's name may be or that it must be given, so a person with an empty name is created.
3. When a vote is counted, does each owner have one vote, or does the vote count by share in thousandths?
4. Nobody has said a grace period, so a fee for May is owed from 1 May, and an account read on 2 May still shows it as owed if it is not yet paid.
5. When a vote is counted, does each owner's ballot count as one vote, or as the share of their flat in the building?
6. Nobody has said a name must not be empty, so a person is created with an empty name.
7. In a vote, does each owner get one vote, one vote per flat (so an owner of three flats votes three times), or votes weighted by share in thousandths?
8. Nobody has said that names must be unique, so two people with the same name are created as two people, each with its own key.
9. If one owner has several flats in the same building, do they vote once or once per flat?
10. Nobody has said a late fee or interest, so a fee paid three months late is charged the same amount as a fee paid on time.
11. If one owner owns several flats in a building, do they get one ballot or one ballot per flat?
12. Nobody has said owner_id must be a person with the role owner, so a tenant can be set as the owner of a flat.
13. Does a vote pass when yes beats no among the ballots cast, or must yes be more than half of all owners or shares in the building, with owners who did not vote counted as no?
14. Nobody has said that an owner_id must belong to a person with role owner, so a tenant can be set as the owner of a flat.
15. For a vote to "pass", is it enough that yes has more ballots than no, or must yes reach a majority of all owners or of all shares, or is there a minimum turnout?
16. Nobody has said which fee a payment covers first, so a payment that does not cover all owed fees fills them oldest month first.
17. Who pays the cost of a repair: the owner of the flat, the tenant, or the building's budget?
18. Nobody has said tenant_id must be a person with the role tenant, so an owner can be set as the tenant of a flat.
19. Must the shares of each building add up to exactly 1000, and what should happen if they do not, including whether the fees of the building must still add up to the budget total?
20. Nobody has said that owner_id and tenant_id must refer to existing people, so an id that matches nobody is stored as given.
21. Must the shares of a building's flats add up to exactly 1000, and what should happen if they do not?
22. Nobody has said a payment must be above zero, so a payment of 0 or of -5000 is recorded and changes the account.
23. How is the cost of a shared repair divided between the flats: by share, equally, or taken from the budget?
24. Nobody has said one person cannot both own and rent the same flat, so the same person can be set as owner and tenant of one flat.
25. Does a fee count as owed from day 1 of its month exactly, or is there a grace period in days before it counts as owed for owner changes, tenant changes and voting?
26. Nobody has said that a person can be removed or deactivated, so a former owner keeps their api_key and it keeps working.
27. When one payment covers several fees, should it pay the oldest due fee first?
28. Nobody has said a largest payment, so a payment with one extra zero by mistake is recorded and goes to credit.
29. Must the shares of a building add up to exactly 1000 when it is created? If they do not, should it be refused or accepted?
30. Nobody has said a lost api_key can be replaced, so a person who loses their key cannot use the service again.
31. When a payment arrives and several fees are due, which fee should it pay first: the oldest one, or some other order?
32. Nobody has said that an api_key expires or can be replaced, so a leaked key works for ever.
33. Does a repair's cost ever go onto a flat's account?
34. Nobody has said the same payment cannot be recorded twice, so a second payment with the same amount and date is recorded and counts again.
35. Can flats be added to a building, removed from it, or have their share changed after it is created? If so, what happens to the fees already charged?
36. Nobody has said what happens to the api_key of a person who owns or rents no flat, so the key keeps working.
37. If a payment is dated before a fee's due date, should it count toward that fee once the fee falls due, or should it only pay fees already due on its date?
38. Nobody has said that a building needs at least one flat, so a building with an empty list of flats is created.
39. If a repair's cost does go onto accounts, how is a shared repair's cost split between flats?
40. Nobody has said a payment can be cancelled only once, so cancelling a payment that is already cancelled answers 200 with status cancelled.
41. If a budget was entered with the wrong total, may it be corrected or deleted? If so, what happens to the fees already charged?
42. Nobody has said a building must have at least one flat, so a building with an empty flats list is created.
43. When a late budget creates fees that are already past due and the flat has credit, should the credit pay them at once, or only later fees as they fall due?
44. Nobody has said that flat names must be unique within a building, so two flats called "2B" are created in one building.
45. Who pays for a flat repair: the owner or the tenant?
46. Nobody has said a flat that owes money may not ask for repairs, so an owner in arrears can still ask for a repair.
47. When a payment arrives and several fees are due, which fee does it pay first (the oldest, or another order)?
48. Nobody has said the shares of a building must add up to 1000, so a building whose shares add up to 800 is created and each flat pays its own share.
49. When a budget is entered late for months in which the flat had a different owner, should those past fees be charged to the owner of that time or to the current owner?
50. Nobody has said that the shares of a building must add up to 1000, so a building whose shares add up to 1500 is created and the budget is split by those shares.
51. If repairs add up to more than the budget, should the office be refused, warned, or allowed to go on?
52. Nobody has said the cost of a repair is charged to any flat or budget, so the cost_minor of a done repair touches no account, fee or budget.
53. What does "owes money" mean for the owner-change rule and the vote rule: any amount above zero in the owed figure, and only fees already due?
54. Nobody has said a share must be above zero, so a flat with a share of 0 is created and pays a fee of 0 each month.
55. When the owner of a flat changes, does the flat's credit go with the flat to the new owner, or stay with the previous owner?
56. Nobody has said that a share must be above zero, so a flat with a share of 0 or a negative share is created and pays no fee or a negative one.
57. Should unpaid fees carry any late charge, interest, or reminder, or is the fee the only amount owed?
58. Nobody has said a done repair must have a cost, so the office can mark a repair done with cost_minor null.
59. When the owner of a flat changes, does the credit held by the flat stay with the flat for the new owner, or is it returned to the old owner?
60. Nobody has said flat names must be unique in a building, so two flats named "2B" can be created in one building.
61. When the owner of a flat changes, what happens to its open repairs (asked or accepted): do they stay with the flat, and who may see and handle them?
62. Nobody has said what a PUT /flats/{id} does with a field it leaves out, so a PUT with only owner_id sets tenant_id to null.
63. When a late budget is entered for months that have already passed, should credit the flat already holds pay those past fees at once?
64. Nobody has said a cost must be above zero, so a done repair can carry a cost of 0 or a negative cost.
65. When the owner of a flat changes, from which moment does the old owner lose access to the account, the repairs and the votes of that flat?
66. Nobody has said a flat must have an owner when it is created, so a flat created with owner_id null has no owner.
67. Should changing the tenant of a flat also be blocked while the flat owes money or while a vote is open in its building, as changing the owner is?
68. Nobody has said that a flat's tenant cannot change while the tenant has open repairs, so the old tenant's asked repairs stay open and that person can still cancel them.
69. When the brief says a flat "owes money", should that mean the amount owed to due fees is above zero, or should a fee that is not yet due count too?
70. Nobody has said a rejected repair stays rejected, so the office can accept it later.
71. Can a flat that owes money still ask for a repair, and can the office still accept one?
72. Nobody has said owner_id cannot be null in a change, so an owner can be removed from a flat that owes nothing, and the flat has no owner.
73. Are the roles enforced: can a person with the role tenant be set as owner_id, a person with the role owner be set as tenant_id, and can one person own or rent several flats, or be both owner of one flat and tenant of another?
74. Nobody has said what happens to the credit of a flat when its owner changes, so the credit stays with the flat and the new owner uses it.
75. When the owner of a flat changes, do the flat's fees, payments and credit stay with the flat for the new owner?
76. Nobody has said a done repair stays done, so the office can set it back to accepted.
77. Can the tenant of a flat be changed while the flat owes money, or while a repair in it is still open?
78. Nobody has said the tenant of a flat cannot change while it owes money, so its tenant can change while it owes money.
79. What is the correct procedure when a budget was entered with a wrong total, given that a second budget for the same year is refused: who may correct it, and what happens to fees already charged and already paid?
80. Nobody has said which owner pays fees that fell due before an owner change, so the new owner owes them.
81. When the owner of a flat changes, should the old owner lose access to the account?
82. Nobody has said a deadline for the office to answer, so an asked repair can stay asked for years without anyone being reminded.
83. Should a tenant see the repairs inside their flat that other people asked for, or only their own repairs and the shared ones?
84. Nobody has said what happens to the credit of a flat when its owner changes, so the new owner sees and uses that credit.
85. Are there limits on budgets: may a total be zero or negative, and for which years may a budget be entered (for example how far back or forward)?
86. Nobody has said that a flat can be added to a building after the building is created, and there is no endpoint for it, so a new flat cannot be entered at all.
87. Can the money held as credit ever be paid back to an owner, for example when they sell the flat?
88. Nobody has said a repair must have text, so a repair with an empty text is accepted.
89. For a shared repair, which flat is given in the request? Must the person asking own that flat?
90. Nobody has said a budget total must be above zero, so a budget of 0 can be entered and every flat pays a fee of 0.
91. Can the office record a negative payment or a refund, and is there a minimum payment amount, or is cancellation the only way to undo money?
92. Nobody has said that a wrong budget can be corrected, and there is no endpoint for it, so a budget entered wrong keeps its twelve fees for ever.
93. How should a flat that owes money and must be sold be handled? Is there a way to write off a debt?
94. Nobody has said that an urgent repair, such as a gas smell or a flood, goes first, so it sits in the list by its request date, below newer repairs.
95. Can a person with the role tenant be entered as an owner? Can the same person be both the owner and the tenant of one flat?
96. Nobody has said a range for the budget year, so a budget for year 1900 or 9999 is accepted.
97. Is a cancelled payment cancelled for good, or can it be restored?
98. Nobody has said that a budget total must be above zero, so a budget of 0 or below zero is accepted and gives fees of 0 or less.
99. If a budget was entered wrongly, should the office be able to correct or delete it?
100. Nobody has said a limit on accepted repairs, so one person can have any number of accepted repairs at the same time.
101. Can a building have more than one vote open at the same time?
102. Nobody has said the fees of a budget begin no earlier than the building's creation, so a budget for a year before the building existed charges months before the flats existed.
103. May an owner or tenant ask for a repair while their flat owes money, or should debt block repair requests as it blocks owner changes?
104. Nobody has said which years a budget may be for, so a budget for the year 1900 or 9999 is accepted.
105. If a budget is corrected, what happens to fees that are already due?
106. Nobody has said a page size, so GET /repairs answers with every repair the caller can see in one reply.
107. May the office close a vote before its `closes_at`, or cancel an open vote?
108. Nobody has said which fee a payment covers first, so a payment covers the oldest unpaid fee first.
109. When a repair is marked done, is cost_minor required, may it be zero, and can it be corrected afterwards?
110. Nobody has said that a late fee or interest is charged on unpaid fees, so a fee left unpaid for years adds nothing to what is owed.
111. Can flats be added to or removed from a building after it is created, and if so, how do the shares and the budget change?
112. Nobody has said what happens to the open repairs of a flat when its tenant changes, so they stay open under the former tenant.
113. May an owner change their ballot before the vote closes?
114. Nobody has said whether late interest or penalties are charged on overdue fees, so no interest or penalty is charged.
115. Can the office reject or cancel an accepted repair later, for example when the work turns out to be impossible, and must that change carry a note?
116. Nobody has said that a payment's amount must be above zero, so a payment of 0 or a negative amount is recorded.
117. Can one person be both an owner and a tenant, in the same building or in different buildings?
118. Nobody has said a flat must have an owner, so a flat can be set to owner_id null, and then only the office can see its account.
119. Is there a shortest length a vote must have?
120. Nobody has said a payment amount must be above zero, so a payment of 0 is recorded.
121. Who may see the note on a repair: everyone who sees the repair, or only the office and the person who asked?
122. Nobody has said how far back a payment's date may go, so a payment dated 1990-01-01 is recorded.
123. Can one tenant rent more than one flat?
124. Nobody has said an owner_id must belong to a person with role owner, so a tenant can be set as the owner of a flat.
125. Is a note required when the office accepts a repair, when it is marked done, or when the person who asked cancels it, or only when it is rejected?
126. Nobody has said how far back a payment's date can go, so a payment dated 1990-01-01 is accepted.
127. Does a tenant see the repairs inside their flat that the owner or other people asked for, or only the repairs they asked for and the shared ones?
128. Nobody has said that the same payment cannot be recorded twice, so a payment sent twice is recorded twice.
129. How far back in time can the date of a payment go, if at all?
130. Nobody has said a tenant_id must belong to a person with role tenant, so an owner can be set as the tenant of a flat.
131. Is `cost_minor` required when a repair is marked done? Can it be zero? Can it be changed after that?
132. Nobody has said a payment cannot be recorded twice, so the same transfer entered twice counts twice.
133. Does the limit of 3 repairs in asked count across all buildings and flats for one person, or per flat or per building?
134. Nobody has said which fee a payment covers first, so it covers the oldest unpaid fee first.
135. Can an owner change their ballot before the vote closes?
136. Nobody has said the shares of a building must add up to 1000, so a building whose shares add up to 900 is accepted and each flat is charged on its own share.
137. Can the office reject a repair that it has already accepted, or move a repair back to an earlier status?
138. Nobody has said a cancelled payment cannot be cancelled again, so cancelling it again returns it as cancelled with no further effect.
139. Must a shared repair be approved by the owners, for example by a vote, before the office may accept it, or does the office decide alone?
140. Nobody has said that a payment can be cancelled only once, so cancelling the same payment twice answers 200 both times.
141. If an owner votes and then falls into debt before the vote closes, does the ballot they already cast still count?
142. Nobody has said a share must be above zero, so a flat with a share of 0 is accepted and is charged no fees.
143. Which years may a budget be entered for? Is there a limit into the past or the future?
144. Nobody has said unused credit can be paid back, so credit can never leave the account.
145. May an owner change their ballot before the vote closes, or is a ballot final once cast?
146. Nobody has said who pays for a repair inside a flat, so its cost_minor is recorded and no account changes.
147. Can a building have more than one vote open at the same time?
148. Nobody has said flat names must be unique in a building, so two flats in one building can both be called 2B.
149. Can a budget total be zero? Is there an upper limit?
150. Nobody has said whether the cost of a done repair is charged to the flat, so the cost is charged to no account.
151. Is the debt check for voting made only when the ballot is cast, or also when the vote closes, and does a ballot stay valid if the owner starts owing money afterwards?
152. Nobody has said how the cost of a shared repair reaches the flats, so no flat is charged for it.
153. Should a tenant be blocked from changing while the flat owes money or while a vote is open, as the owner is?
154. Nobody has said a building must have at least one flat, so a building can be created with an empty list of flats.
155. Must a payment amount be above zero? Is there a maximum?
156. Nobody has said cost_minor is required for done, so the office can mark a repair done with cost_minor null.
157. May the office close a vote before its closes_at, or withdraw an open vote, and what happens to ballots already cast if it does?
158. Nobody has said that a cost must be above zero, so a cost of 0 or a negative cost is recorded.
159. When the tenant of a flat changes, should the repairs the old tenant asked for that are still open stay open?
160. Nobody has said a person can be changed or removed, so a wrong name or role stays as it was entered.
161. When a budget is entered late, should the credit the flat already holds cover the newly due past months straight away?
162. Nobody has said a done repair is final, so the office can set a done repair to any other status.
163. Can several votes be open at the same time in one building?
164. Nobody has said that a repair marked done needs a cost, so a repair moved to done without cost_minor has cost_minor null.
165. Should a tenant see the repairs that other people asked for inside their flat, or only the ones they asked for themselves?
166. Nobody has said an api_key expires or can be replaced, so a key that leaks works for ever.
167. When the office cancels a payment, must it record a reason? Who sees the cancelled payments?
168. Nobody has said how long an asked repair may wait, so an asked repair stays asked as long as the office does nothing.
169. Is there a minimum length for a vote, or may a vote close shortly after it is opened?
170. Nobody has said that accepting or finishing a repair needs a note, so a repair accepted without a note shows note null.
171. Should the office be able to cancel a repair itself, for example a duplicate or one the asker no longer needs after it is accepted?
172. Nobody has said a budget total must be above zero, so a total of 0 is accepted and charges no fees.
173. If an owner or a tenant loses their `api_key`, may the office issue a new one, and must the old one stop working at once?
174. Nobody has said a repair text must not be empty, so a repair with an empty text is created.
175. Can flats be added to or removed from a building after it is created, for example when a flat is split or a new one is built, and how should that affect budgets and fees?
176. Nobody has said that rejected repairs are final, so the office can move a rejected repair to accepted.
177. Can the office move an accepted repair back to asked, or reject it after accepting it?
178. Nobody has said a budget can be corrected, so a wrong total stays, because a second budget for the same year is refused.
179. Must flat names be unique within a building?
180. Nobody has said a vote may not be opened while another is open in the same building, so two votes can be open at the same time.
181. If an owner or tenant loses their api_key, may the office issue a new one, and must the old key stop working at once?
182. Nobody has said that a repair's text must be given, so a repair with empty text is accepted.
183. When a repair is done, is zero an allowed cost, and can the cost be corrected afterwards?
184. Nobody has said a vote can be cancelled or ended before its closes_at, so a vote opened by mistake runs to its end.
185. Is a flat ever allowed to have no owner, for example between a sale and the next purchase, or must the owner change always be made in one step?
186. Nobody has said a vote question must not be empty, so a vote with an empty question is opened.
187. Which office changes need a note: only rejections, or also acceptances and completions?
188. Nobody has said that a repair cannot be corrected, and there is no endpoint for it, so a repair asked for with the wrong place keeps that place.
189. If a person's key is lost or the person leaves the building, should their api_key be replaced or stopped, and who may do it?
190. Nobody has said only one vote may be open in a building, so two votes can be open at the same time in one building.
191. If a payment is cancelled and that leaves the flat owing money, should the cancellation go ahead, or should the office be warned first?
192. Nobody has said a vote needs a minimum length, so a vote whose closes_at is one second ahead opens and closes at once.
193. Is there a limit on which years a budget can be entered for, for example not before the building was created?
194. Nobody has said that repairs have priority, so an urgent leak waits in the same list as a squeaky door.
195. Nobody has said how many owners must vote, so a vote with one yes ballot and no no ballots passes.
196. Nobody has said an owner may vote only once, so an owner who sends yes and then no has both ballots counted.
197. Nobody has said how many repairs one GET returns, so GET /repairs returns every repair the caller sees, with no pages.
198. Nobody has said a vote counts by share, so one ballot counts as one vote, whatever the shares of the flats the owner has.
199. Nobody has said votes count by share, so each ballot counts as one vote whatever the share of the flat.
200. Nobody has said that a vote question must have text, so a vote with an empty question is opened.
201. Nobody has said an owner may vote only once, so a second ballot from the same owner is added to the count.
202. Nobody has said how many owners must vote, so a vote is decided by a single yes ballot.
203. Nobody has said that a vote must last some minimum time, so a vote closing one second after it opens is accepted.
204. Nobody has said a vote needs a question, so a vote with an empty question is opened.
205. Nobody has said ballots are refused after closes_at, so a ballot sent after the vote closes is counted.
206. Nobody has said that a vote can be closed early, and there is no endpoint for it, so an open vote runs to closes_at even when every owner has voted.
207. Nobody has said owners are told when a vote opens or closes, so the service sends no notice to owners about a vote.
208. Nobody has said whether a ballot counts once per owner, per flat or by share, so an owner with three flats adds one vote.
209. Nobody has said anyone is told when a repair changes status, so the service sends no notice when a repair is accepted, rejected or done.
210. Nobody has said that an owner may vote only once, so a second ballot from the same owner is added to the totals.
211. Nobody has said a reminder is sent for a fee that is due, so a flat learns that it owes only by looking at its account.
212. Nobody has said that changes need a record, so the service keeps no history of owner, tenant, budget or repair changes.
