1. When a repair is done, is its cost_minor charged to any flat, and if so, to whom: the owner, the tenant, or both?
2. Nobody has said a name must be filled in, so a person with an empty name is created.
3. Does the cost of a repair (`cost_minor`) become money that the flats owe, or is it kept outside the accounts and the budget?
4. Nobody has said that a person's name cannot be empty, so a person can be created with an empty name.
5. When a repair is done with a cost, does that cost become a charge on the flats' accounts? If so, which flats pay: the flat that asked, or, for a shared repair, every flat in the building by its share?
6. Nobody has said a person's name must be filled in, so a person can be created with an empty name, and two people can share a name.
7. If a repair cost is charged, how is a shared repair split between flats: by share, equally per flat, or some other way?
8. Nobody has said two people cannot have the same name, so two people with the same name can be created.
9. If a repair cost is charged to the flats, is a shared repair split among the flats by share, charged only to the flat that asked, or split some other way?
10. Nobody has said that a flat's owner_id must belong to a person with the role owner, so a tenant can be made the owner of a flat.
11. Is a vote counted per owner (person) or per flat? If one owner has several flats in a building, do they get one vote or one vote per flat?
12. Nobody has said an owner_id must belong to a person with role owner, so a tenant can be set as the owner of a flat.
13. If a repair cost is charged to the owner or tenant, does it appear in the flat's account, and does it count toward owed_minor?
14. Nobody has said a person's name or role can be changed; no call changes them, so they stay as created.
15. By "owes money", do you mean `owed_minor` above zero (fees due and unpaid), or does a flat with credit, or with fees not yet due, count differently for the owner-change block and the voting block?
16. Nobody has said that a flat's tenant_id must belong to a person with the role tenant, so an owner can be made the tenant of a flat.
17. Are votes weighted by the flat's share (in thousandths), or does each counted owner or flat count as one vote regardless of share?
18. Nobody has said a flat's tenant cannot also be its owner, so one person can be both owner and tenant of the same flat.
19. Must the shares of a building add up to exactly 1000 when it is created, and should creation be refused if they do not?
20. Nobody has said how a person's api_key is revoked, so a former owner's key keeps working.
21. Must the shares of a building add up to exactly 1000, and if they do not, should the building be refused or accepted as entered?
22. Nobody has said how a person gets a new api_key after losing the old one, so a person who loses their key cannot call the service again.
23. What does it take for a vote to pass: a simple majority of the votes cast, a minimum turnout, or a majority of all owners or shares?
24. Nobody has said an api_key expires or can be replaced, so a key works forever and a lost key cannot be replaced.
25. When a payment arrives while fees are owed, which fee does it pay first: the oldest due fee, or another order?
26. Nobody has said a building needs a flat, so `POST /buildings` with an empty `flats` list creates a building with no flats.
27. When a late budget creates fees for months that have already passed, should the credit the flat already holds cover those fees straight away?
28. Nobody has said that an api_key stops working, so a key keeps working after its person stops owning or renting any flat.
29. Should owners be able to abstain, or must every owner who votes choose yes or no?
30. Nobody has said a building needs at least one flat, so a building can be created with an empty flats list.
31. When credit is smaller than a fee that falls due, does the credit pay part of that fee now, or wait until it can cover the whole fee?
32. Nobody has said the shares of a building must add up to 1000, so a building whose flats add up to 3000 is created.
33. When money pays several due fees, which fee is paid first: the oldest, the newest, or another order?
34. Nobody has said that a building must have at least one flat, so a building can be created with an empty flats list.
35. Can an owner change or withdraw a ballot before the vote closes, or is the first ballot final?
36. Nobody has said the shares of a building must add up to 1000, so flats with shares totalling 900 or 1300 are accepted.
37. When a budget is entered late and makes past fees due, should existing credit pay those fees immediately, and in what order?
38. Nobody has said a share must be above zero, so a flat with share 0 is created.
39. Does the date of a payment decide which fees it covers, or does money always go to the fees that are due at the moment it is recorded?
40. Nobody has said that the shares of a building must add up to 1000, so a building whose shares add to 900 pays only 90% of its budget.
41. Can the office close a vote before its `closes_at`, or must every vote run its full time?
42. Nobody has said a share must be above zero, so a flat with share 0 or a negative share is accepted and pays a fee of 0 or a negative fee.
43. When the owner of a flat changes, do the flat's credit and its future unpaid fees go with the flat to the new owner, or does anything return to the old owner?
44. Nobody has said flats in one building need different names, so two flats named 2B can be created in one building.
45. Can a payment be zero or negative, for example to record a correction or a refund?
46. Nobody has said that a share must be more than zero, so a flat with a share of 0 pays no fees.
47. Is there a minimum length for a vote?
48. Nobody has said flat names must be unique within a building, so two flats named "2B" can be created in one building.
49. After the owner of a flat changes, can the former owner still see that flat's account and the repairs they asked for?
50. Nobody has said two buildings cannot have the same name, so a building can be created with the name of another.
51. Can the office correct a wrong budget total, and if so how, given that a second budget for the same year is refused?
52. Nobody has said that flat names must be unique within a building, so a building can have two flats named 2B.
53. Can more than one vote be open at the same time in one building?
54. Nobody has said a building name must be unique, so a second building with the same name is created.
55. Does "owes money" for the owner-change rule and the voting rule mean owed_minor above zero at that moment, counting only fees already due?
56. Nobody has said an `owner_id` must belong to a person with role owner, so a tenant can be made owner of a flat.
57. Can budgets be entered for any year, however far in the past or in the future?
58. Nobody has said that flats can be added to a building after it is created, and no call does it, so a flat left out at creation can never be added.
59. If an owner has voted and then starts to owe money before the vote closes, does their ballot still count?
60. Nobody has said owner_id must refer to a person who exists, so a flat can be created with an owner_id that matches nobody.
61. Who is liable for a rented flat's fees and repair costs: the owner, the tenant, or both?
62. Nobody has said a `tenant_id` must belong to a person with role tenant, so an owner can be made tenant of a flat.
63. When the owner of a flat changes, does the flat's credit stay with the flat for the new owner, or should the previous owner get it back?
64. Nobody has said which years a budget can be entered for, so a budget for the year 1900 is accepted and charges twelve fees.
65. Must the shares of the flats in a building add up to exactly 1000 when the building is created? If they add up to less or more, what should happen?
66. Nobody has said a tenant cannot be changed while the flat owes money, so the tenant of a flat that owes money can be changed.
67. Can a person with the role owner be given as tenant_id of a flat, and a person with the role tenant be given as owner_id?
68. Nobody has said the owner and the tenant of a flat must be different people, so one person can be both on the same flat.
69. Is there any way to pay out credit to an owner, for example when a flat is sold or a tenant moves out?
70. Nobody has said that a budget total cannot be negative, so a total of -1200000 is accepted and every flat gets negative fees.
71. When the owner of a flat changes while the flat holds credit, does the credit stay with the flat for the new owner, or is it returned to the former owner?
72. Nobody has said a budget total must be above zero, so a budget with total 0 or a negative total is accepted and every flat gets fees of 0 or less.
73. Can the same person be both owner and tenant of the same flat?
74. Nobody has said a tenant cannot be changed while the flat owes money, so `PUT /flats/{id}` changes the tenant of a flat that owes money.
75. Should a payment that the bank took back after the 60-day window be cancellable by an exception, or is it always refused?
76. Nobody has said that an overdue fee gets a late charge or interest, so an overdue fee stays at its amount.
77. Should a new owner see the flat's account from before they took it over (all fees and payments), or only from the date they took it over?
78. Nobody has said which years are valid, so a budget for year 1900 or year 9999 is accepted.
79. In a vote, does each owner count once, each flat count once, or each flat count by its share in thousandths?
80. Nobody has said a budget must be above zero, so a `total_minor` of -50000 is accepted and gives negative monthly fees.
81. Votes: does an owner with several flats in the building get one vote or one vote per flat, and are the yes and no totals counted per person or weighted by share?
82. Nobody has said that a flat can be exempt from fees, so every flat pays its share, including a flat that is empty or owned by the building itself.
83. Should a change of tenant follow the same rules as a change of owner (no money owed, no open vote), or is a tenant change always allowed?
84. The service has no endpoint to change or delete a budget, and nobody has said how a wrong budget is corrected, so a wrong total stays in force and a corrected budget for that year is refused.
85. Can an owner change a ballot or vote again before the vote closes?
86. Nobody has said which years a budget may cover, so a budget for the year 1900 is accepted.
87. Can an owner change a ballot before the vote closes, or is the first ballot final?
88. Nobody has said which fee a payment covers first, so a payment covers the earliest unpaid fee first.
89. Can a person with the role `tenant` be set as an `owner_id`, a person with the role `owner` be set as a `tenant_id`, or one person be both owner and tenant of the same flat?
90. Nobody has said a payment amount must be above zero, so a payment of 0 or a negative payment is recorded as given.
91. If an owner votes and their flat falls into debt afterwards, does that ballot still count?
92. Nobody has said a mistaken budget can be corrected or removed, so it stays as entered and its fees stay as they are.
93. If an owner votes and then later stops owning the flat or starts owing money, does the ballot stand?
94. Nobody has said that a payment's amount cannot be negative, so a payment of -12500 is recorded and reduces what the flat has paid.
95. In which order are the fees paid when one payment covers several: oldest first, or by some other rule?
96. Nobody has said a largest amount for one payment, so a payment of any size is recorded, and the part above what is owed waits as credit.
97. Can more than one vote be open in the same building at the same time?
98. Nobody has said an unpaid fee carries no late charge, so an unpaid fee never grows.
99. Can several votes be open in the same building at the same time?
100. Nobody has said that the same payment cannot be recorded twice, so a payment sent twice is recorded twice and counts twice.
101. Can a payment have a zero or negative amount, for example to correct a mistake or to record money going back to the owner?
102. Nobody has said how far back a payment's date may go, so a payment dated 1900-01-01 is accepted.
103. Is there a minimum length for a vote, or may closes_at be any time in the future up to 30 days away?
104. Nobody has said money in credit can be paid back, so `credit_minor` stays as credit forever.
105. Can the office cancel an open vote or change its `closes_at`?
106. Nobody has said how far back a payment's date can be, so a payment dated 1990-01-01 is recorded.
107. Can the office return money held as credit to an owner who asks for it, and should the service record that return?
108. Nobody has said which fee a payment covers first, so the service covers the oldest unpaid fee first.
109. Can a budget total of zero be entered, and how is a wrong budget corrected, since a second budget for the same year is refused?
110. Nobody has said which due fee a payment covers first, so the service covers the oldest unpaid fee first.
111. Is there a minimum length for a vote, or can it close almost at once?
112. Nobody has said that a payment can be cancelled only once, so a second cancellation of the same payment is accepted and leaves it cancelled.
113. If the bank took back only part of a payment, should the office be able to cancel just that part?
114. Nobody has said a payment must be unique, so the same amount on the same date recorded twice is counted twice.
115. May a budget year be earlier than the building's creation, or be set far in the future, and is there any limit?
116. Nobody has said a payment must be above zero, so a payment of -12500 is recorded.
117. Should changing the tenant of a flat, including setting it to `null`, also be blocked while the flat owes money or while a vote is open, as the owner change is?
118. Nobody has said how credit is paid back, so money in credit stays on the flat's account and no call returns it.
119. If a payment was recorded on the wrong flat, should the office cancel it and record it again, or move it to the right flat?
120. Nobody has said a reason is needed to cancel a payment, so a payment can be cancelled with no reason recorded.
121. How far back may a payment date go, and is there any limit?
122. Nobody has said how far back a payment's date can go, so a payment dated 2001-01-01 is recorded and waits as credit.
123. Can a person with the role `tenant` be set as the owner of a flat, and a person with the role `owner` as the tenant?
124. Nobody has said that the tenant of a flat cannot change while the flat owes money, so the tenant of a flat in debt can be replaced.
125. Is the 60-day cancellation window the same for every payment, or should the office be able to make an exception, for example for a late bank reversal?
126. Nobody has said a cancelled payment cannot be cancelled again, so cancelling it again answers 200 and changes nothing.
127. When a payment is cancelled and fees it paid become owed again, should the cancellation still go through even if the flat then owes money?
128. Nobody has said the same payment cannot be entered twice, so a payment entered twice is recorded twice.
129. Can the shares, the flats or the owners of a building change after it is created, for example to add a flat or split one? Is a building with no flats allowed?
130. Nobody has said that a flat in debt cannot ask for a repair, so a flat that owes money can ask for repairs.
131. Can a year's budget be corrected or withdrawn after it is entered, for example for a typing error, given that a second budget for the same year is refused?
132. Nobody has said a flat that owes money cannot ask for repairs, so an owner who owes money can still ask for a repair.
133. Which repair status changes are allowed: can the office reject an accepted repair, move an asked repair straight to done, or reopen a done or rejected repair?
134. Nobody has said a flat in a building with no budget cannot take payments, so a payment to it is recorded and waits as credit.
135. Can two flats in the same building have the same name?
136. Nobody has said that a repair's text cannot be empty, so a repair with an empty text is recorded.
137. Does a budget year run from January to December, or does any building have another financial year?
138. Nobody has said a repair needs a text, so a repair can be asked with an empty text.
139. Must cost_minor be given when a repair is marked done, can it be zero, and can it be changed after the repair is done?
140. Nobody has said a payment can be cancelled only once, so cancelling a cancelled payment answers `200` again.
141. Which status changes are allowed for repairs? For example, can the office reject an accepted repair, go from `asked` straight to `done`, or move a `done` repair back?
142. Nobody has said that a repair must be accepted before it is done, so a repair can go from asked straight to done.
143. Can flats be added to or removed from a building after it is created? If a flat is added later, what does it owe for budgets already entered?
144. Nobody has said the status of a repair must go through each step in order, so the office can move a repair from asked straight to done.
145. Can the office cancel a repair on behalf of the person who asked, or only that person can cancel it?
146. Nobody has said a cost must be above zero, so a repair sent as `done` with `cost_minor` -8000 is saved.
147. Can the office cancel a repair, or only the person who asked for it?
148. Nobody has said that a rejected repair cannot be accepted later, so a rejected repair can be accepted after it was rejected.
149. Should an owner whose flat owes money still be allowed to ask for repairs?
150. Nobody has said a done repair needs a cost, so a repair can be marked done with cost_minor left null.
151. When the office changes a repair's status without a note, should the repair show null, or the note of the last change that had one?
152. Nobody has said a repair marked `done` needs a cost, so `{"status": "done"}` is accepted and `cost_minor` stays `null`.
153. Is a `note` required when a repair is accepted, marked done or cancelled, or only when it is rejected?
154. Nobody has said that a done repair cannot be changed, so a done repair can be set back to accepted or given a new cost.
155. Can the office move a repair back (for example from `accepted` to `asked`, or from `rejected` to `asked`) when it made a mistake, or must a mistake be handled some other way?
156. Nobody has said a cost must be above zero, so a cost of 0 or a negative cost is stored.
157. If an owner who owns several flats in a building asks for a shared repair, which flat_id is recorded?
158. Nobody has said a repair must be accepted before it is done, so a repair in `asked` can be sent straight to `done`.
159. Must `cost_minor` be given when a repair is marked done, can it be zero, and can it be corrected later?
160. Nobody has said that cost_minor is required when a repair is done, so a repair can be done with cost_minor null.
161. Can a repair be done with a cost of zero, and can the cost of a repair that is already `done` be corrected later?
162. Nobody has said which changes are allowed after done or rejected, so the office can move a done repair back to asked.
163. Does the limit of 3 open repairs count across all buildings, and what happens to an open repair when its requester stops being the owner or tenant of the flat?
164. Nobody has said a rejected repair stays rejected, so the office can move it to `accepted`.
165. Should an owner or tenant whose flat owes money still be allowed to ask for repairs, or should the request be refused?
166. Nobody has said whether a repair's cost is charged to any flat, so the cost of a done repair never reaches any account.
167. If the person who asked for an open repair stops being the owner or tenant of that flat, can they still cancel it, and should the repair stay open?
168. Nobody has said a limit on the list of repairs, so GET /repairs returns every repair ever asked, with no pages.
169. Can a tenant see repairs inside their flat that the owner asked for?
170. Nobody has said a done repair cannot be changed, so sending `done` again with a new `cost_minor` replaces the first cost.
171. Should the tenant of a flat see the repairs that the owner asked for inside that flat?
172. Nobody has said that a repair asked by mistake can be removed, so it stays in the list until it is rejected or cancelled by its asker.
173. Should the tenant of a flat see the repairs inside the flat that other people asked for, such as the owner's repairs?
174. Nobody has said a vote needs a minimum length, so a vote can close one second after it opens.
175. Must flat names be unique within a building, and can a building be created with no flats?
176. Nobody has said a repair needs text, so a repair asked with an empty `text` is saved.
177. When a tenant leaves or an owner changes, do the repairs asked by the former person stay open, and can that former person still see them?
178. Nobody has said that GET /repairs returns its answer in pages or with a limit, so the answer lists every repair ever asked.
179. If a person's `api_key` is lost or leaked, should the office be able to issue a new one, and should the old key stop working at once?
180. Nobody has said only one vote may be open in a building, so several votes can be open in the same building at once.
181. Should a tenant see the account of their flat, with fees, owed amount and credit, or only the owner and the office?
182. Nobody has said who pays for a shared repair, so its `cost_minor` is charged to no flat and no account changes.
183. Should interest, penalties or reminders apply to fees that are paid late?
184. Nobody has said that a tenant sees the repairs inside their flat that the owner asked for, so the tenant does not see them.
185. When a person leaves the building, should their `api_key` stop working, and can a new key be issued to them?
186. Nobody has said a question is needed, so a vote can be opened with an empty question.
187. Nobody has said a flat has a limit on repairs, so one flat can have any number of repairs over time.
188. Nobody has said that a building can have only one open vote at a time, so two votes can be open in the same building at once.
189. Nobody has said a ballot counts by share, so every ballot counts as one vote, whatever the share of the flat.
190. Nobody has said a tenant cannot see flat repairs asked by the owner, so the tenant does not see them.
191. Nobody has said that the office can close a vote before its closes_at, so an open vote stays open until its closing time.
192. Nobody has said an owner may vote only once, so a second ballot from the same owner is added to the totals.
193. Nobody has said a repair list has a size limit, so `GET /repairs` returns every repair the caller sees in one answer.
194. Nobody has said that a vote can be cancelled or deleted, so a vote opened by mistake runs until its closing time.
195. Nobody has said voting stops when the vote closes, so a ballot sent after closes_at is counted.
196. Nobody has said an owner who owes money cannot ask for a repair, so that owner can ask for repairs.
197. Nobody has said whether a vote counts owners or shares, so each ballot counts as one vote and an owner with three flats has one vote.
198. Nobody has said what happens to the credit of a flat when its owner changes, so the new owner gets the credit that the old owner's payments left.
199. Nobody has said how many ballots a vote needs, so a vote in which one owner votes yes closes as `passed`.
200. Nobody has said that an owner can vote only once, so a second ballot from the same owner is counted as another vote.
201. Nobody has said a building can have only one open vote, so two votes can be open at once in one building.
202. Nobody has said that a ballot cannot be sent after closes_at, so a ballot sent after the vote is closed is still counted.
203. Nobody has said an owner can vote only once, so a second ballot by the same owner is added to the totals.
204. Nobody has said what a vote with no ballots results in, so it closes as failed, because a tie is failed and 0 to 0 is a tie.
205. Nobody has said a ballot cannot be sent after `closes_at`, so a ballot sent after `closes_at` is counted.
206. Nobody has said that an owner's ballot is checked again when the owner starts to owe money, so a ballot cast before that still counts at the close.
207. Nobody has said the office's changes must record who made them, so a payment shows no record of who recorded it.
208. Nobody has said what happens when the owner of a flat changes during an open vote, so the old owner's ballot still counts.
