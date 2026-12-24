1. How long does an appointment last: is every visit a fixed length, or does it depend on the vet, the treatment or the species?
2. Nobody has said how long an appointment lasts, so `end` is set equal to `start`.
3. The booking call gives only a `start`, but the brief needs an end for overlaps and for "fits between 09:00 and 18:00". How long is an appointment: one fixed length, a length per vet, or a length per reason (vaccine, check-up, emergency)?
4. Nobody has said a name must not be empty, so an owner or a vet can be created with the name "".
5. How long does an appointment last? The brief never sets a length, yet every appointment needs an end. Is it one fixed length, a length per vet, a length per type of visit, or chosen by the owner when booking?
6. Nobody has said how many pets an owner may register, so one owner can register a hundred pets.
7. Are the Monday-to-Friday days and the 09:00-18:00 hours in UTC, or in the clinic's local time? If local, which time zone?
8. Nobody has said whether a vet may finish an appointment before its `start`, so a vet can mark an appointment for next week `done` today, and its bill and vaccine dose are created now.
9. Are the Monday–Friday days and the 09:00–18:00 window in UTC, or in the clinic's local time (so they move with daylight saving)?
10. Nobody has said a vet's fee must be above zero, so a vet created with visit_minor 0 or -500 is accepted and bills that fee.
11. Can appointments start at any minute, or only on fixed slots (for example every 15 or 30 minutes)?
12. Nobody has said which species are allowed, so a pet registered as "dragon" is accepted.
13. On which days is the clinic closed (public holidays, Christmas closure, and so on), and may owners book on those days?
14. Nobody has said how long after its `start` an appointment may still be finished, so a booked appointment from last year can be finished today.
15. Which days is the clinic closed (public holidays, Christmas, New Year), and do all four vets work the same hours on the same days?
16. Nobody has said a name or a vet's fee can be corrected, and no call changes them, so a typo stays until a new person is created.
17. Are the Monday-to-Friday and 09:00-18:00 limits in the clinic's local time or in UTC? If local, how do they apply when clocks change?
18. Nobody has said a pet can be removed, and no call removes one, so a pet registered by mistake stays on record.
19. Can a vet block time off (holiday, sickness) in their diary? If so, what happens to the owners' appointments already booked in that time?
20. Nobody has said whether a finished appointment can be finished again, so a second `finish` with another result changes its status and takes its medicines from stock again.
21. Can a vet block time off (holiday, sickness, a training day) so that owners cannot book them, and what happens to appointments already in that time?
22. Nobody has said a person who leaves the clinic can be disabled, and no call does it, so a vet who has left keeps their api_key and can still cancel and finish appointments in their diary.
23. Is the clinic closed on public holidays or on any other days? If so, which days?
24. Nobody has said names must be unique, so a second owner called "Ann Smith" is created with a new id and nothing tells the two apart.
25. When an appointment is finished, which vet fee and medicine prices go on the bill: the ones at booking, at finishing, or the ones current when the bill is made? Does a later price change from a delivery touch bills already made?
26. Nobody has said whether a `missed` finish may list medicines, so medicines sent with `missed` leave the stock and are not billed.
27. If a `booked` appointment passes its start and nobody records `done` or `missed`, should it stay `booked` (still counting toward the owner's limit of 3 and blocking the slot), or be set to `missed` automatically, and after how long?
28. Nobody has said an api_key can be replaced, so an owner who loses their key has no way to get a new one.
29. Should a vet's emergency booking also follow the owner rules (Monday to Friday, 09:00-18:00, the 2-hour notice, the 90-day limit, and the limit of 3 booked appointments)? The brief already exempts emergencies from the debt rule.
30. Nobody has said a vet who leaves the clinic loses access, so the vet's api_key keeps working and they can still see and finish their diary.
31. If a vet cancels an appointment, who pays: nothing, the half fee, or the full fee? Does a bill get made in that case?
32. Nobody has said what happens to a `booked` appointment whose `start` has passed and that nobody finished, so it stays `booked` and counts toward the owner's limit of three.
33. How long after its start can a vet still record `done` or `missed` for an appointment, and can a vet record an outcome before the start time?
34. Nobody has said which species a pet can have, so a pet registered as "snake" or "" is accepted.
35. Can a vet write an emergency for an animal that is not registered yet? If so, who is the owner on the bill, and must that owner be created first?
36. Nobody has said a lost api_key can be replaced, so an owner who loses their key has no way back in to their pets.
37. May a vet finish an appointment before its start time, or long after it? Should either be refused?
38. Nobody has said whether a vet's own cancellation is billed, so a cancellation by a vet never makes a bill.
39. Does a `missed` appointment still occupy the vet's diary slot and the pet's time for the overlap rules, or does it free them?
40. Nobody has said how many pets an owner can register, so an owner can register any number of pets.
41. When we check what an owner owes, do we count only the unpaid part of open bills or the full total of those bills? Do bills for emergency visits count too?
42. Nobody has said owners can list the vets, so an owner has no call that shows which vets exist.
43. If a vet marks an appointment `missed` and sends medicines with it, should that be refused or the medicines ignored?
44. Nobody has said whether a bill can be cancelled or corrected, so a wrong bill stays as it is and can only be paid.
45. For an emergency written after the fact, which owner-only limits apply to a vet's entry: the 2-hour rule, the 90-day rule, the 3-booking limit? Does the no-overlap rule still apply to them?
46. Nobody has said a pet can change owner, and no call changes owner_id, so a pet stays with its first owner for life.
47. Is the 20000 limit compared with the amount still owed, or with the total of the bills?
48. Nobody has said a vet's visit fee must be above zero, so a vet created with visit_minor 0 is accepted and their visits bill at 0.
49. If a `booked` appointment's start has passed and nobody has finished it, should it stay `booked`, become `missed` automatically, or stay open? Should it still count against the owner's limit of 3?
50. Nobody has said whether a payment must be above zero, so a payment of -5000 is accepted and raises what the owner owes.
51. Can a vet write an emergency for any pet in the clinic, or only for pets whose owner has been seen by that vet or is registered with the clinic?
52. Nobody has said a medicine name must be unique, so two medicines named "Rabies" can be created.
53. Can an owner who owes more than 20000 still cancel their appointments?
54. Nobody has said a medicine's price must be above zero, so a medicine created with price_minor 0 is accepted and given for nothing.
55. For the rule that a vet's appointments never overlap and a pet cannot be in two appointments at once, which statuses count: only `booked`, or also `done` and `missed` ones in the past?
56. Nobody has said whether a medicine quantity in a finish must be at least 1, so a quantity of -2 adds units to the stock and credits the bill.
57. Can an owner cancel an emergency appointment that a vet wrote for their pet, and does the 24-hour rule apply to it?
58. Nobody has said a price must be above zero, so a medicine created with price_minor 0 is billed at 0 per unit.
59. Which price is charged for a medicine on a bill: the price when the appointment was booked, the price when it was finished, or the price of the stock actually used?
60. Nobody has said a medicine's name must be unique, so two medicines can both be called "Rabies" with different ids.
61. For the limit of 3 `booked` appointments, do appointments a vet made for the owner's pet count, and do past `booked` appointments count?
62. Nobody has said what status a bill has when its total is 0, so it stays `open` and nobody can pay it.
63. When a vet cancels an appointment, is the owner charged anything, and does the 24-hour rule apply to vet cancellations?
64. Nobody has said stock cannot be negative, so a medicine created with stock -5 is accepted.
65. When a delivery sets a new price, do the units already in stock keep their old price?
66. Nobody has said a delivery must add units, so a delivery of -5 units lowers the stock by 5.
67. Should a vet be able to book a future appointment at any time, not only emergencies? If so, how is an emergency told apart from a normal booking?
68. Nobody has said whether a booking adds its expected fee to what the owner owes, so an owner who owes 19999 cents can book without limit until the appointment is done.
69. For an owner who cancels less than 24 hours before the start: is the vaccine still released back to stock?
70. Nobody has said a delivery must add units, so a delivery of -5 units lowers the stock by 5.
71. The brief lets a vaccine be given once per pet with a 28-day booster. Are paper vaccine cards to be entered as past doses? If so, how should those past doses count for the first-dose and booster rule?
72. Nobody has said a medicine's stock must be zero or more when it is created, so a medicine created with stock -3 is accepted.
73. In an emergency, may a vet put an appointment over an existing owner booking (moving or cancelling that booking), or must the emergency be refused?
74. Nobody has said whether a finish may take a medicine below zero stock, so a finish using 2 units of a medicine with 1 in stock leaves -1.
75. Is the half-fee bill for a late cancellation subject to the 21% VAT like other bills?
76. Nobody has said a medicine has an expiry date, so an expired vaccine stays in stock and can be booked and given.
77. When doses are entered out of order (a dose written later with an earlier date than a dose already recorded), which dose is the first dose and which is the latest for the due dates?
78. Nobody has said medicines expire, so a medicine delivered years ago can still be given at a finish.
79. For the 20000 limit, is the amount owed the total of the unpaid balances of all the owner's open bills? Is exactly 20000 still allowed?
80. Nobody has said whether a vaccine can be booked when its stock is 0, so the booking is made and the stock becomes -1.
81. Is cancelling exactly 24 hours before the start free, or is it charged (the brief says "less than 24 hours")?
82. Nobody has said repeat_days must be above zero, so a vaccine created with repeat_days 0 gets a due_on equal to its given_on.
83. If the stock of a medicine is lower than what the vet records at finish, should the finish be refused, or may the stock go below zero?
84. Nobody has said a vaccine must have repeat_days, so a vaccine_id can name a medicine without repeat_days and its doses get a due_on of null.
85. Are the 2-hour, 24-hour and 90-day limits inclusive at the exact boundary? Are they measured from the moment of the request?
86. Nobody has said whether a delivery's price replaces the price of units already in stock, so all of the stock is sold at the new price.
87. If a medicine in `medicines` is not in stock enough at the time of `finish`, should the finish be refused, or should the stock go below zero?
88. Nobody has said a vaccine is for one species only, so a dog vaccine can be booked for a cat.
89. If a vaccine is out of stock, should an owner be refused a booking for it?
90. Nobody has said repeat_days must be above zero, so a vaccine with repeat_days 0 gets a due_on equal to its given_on.
91. When an owner owes more than 20000, which actions are blocked: booking only, or also registering pets and cancelling?
92. Nobody has said whether medicines have an expiry date, so a medicine delivered years ago is still sold.
93. If a vaccine has no stock left, must booking an appointment for it be refused?
94. Nobody has said vaccine_id must name a vaccine, so a booking with the id of an ordinary medicine is accepted.
95. Can a dose be booked for a pet before the pet is due for it, for example an early dose or a repeat?
96. Nobody has said a vaccine is for one species, so a dog can be booked for any vaccine in the list.
97. May a vaccine dose be booked before its `due_on`? Is there a minimum gap between doses?
98. Nobody has said whether delivery units must be above zero, so a delivery of -20 units lowers the stock.
99. Can a vaccine be booked before its `due_on` (an early booster or an early repeat), or must that be refused?
100. Nobody has said a vaccine with no stock cannot be booked, so booking a vaccine with stock 0 is accepted and the stock goes to -1.
101. Is a vaccine limited to certain species, or can any vaccine be given to any pet?
102. Nobody has said a vaccine booking needs stock, so a vaccine with stock 0 is accepted for a booking and its stock goes to -1.
103. If the booster is not given within 28 days of the first dose, what happens to the due date: does the dose stay on the due list at the 28-day date?
104. Nobody has said whether a medicine's price must be zero or more, so a medicine can be created with a negative price.
105. Is there a minimum gap between doses of the same vaccine, or between a dose and the booster, beyond the 28-day booster rule?
106. Nobody has said a vet can only write appointments with themselves as the vet, so a vet can book an appointment in another vet's diary.
107. May a vet finish an appointment before its start time?
108. Nobody has said stock may not go below zero at a finish, so a finish using 2 units of a medicine with stock 1 leaves the stock at -1.
109. What is the `due_on` of the booster dose itself: `repeat_days` after the booster's `given_on`, or something else?
110. Nobody has said whether a medicine's name must be unique, so two medicines can have the same name.
111. Is each vaccine tied to a species (for example, a dog vaccine must not go to a cat)? If so, must a booking with the wrong species be refused?
112. Nobody has said which days the clinic is closed, so an owner can book an appointment on 25 December.
113. May a vet mark an appointment as missed before its start time? If only after it has begun, how long after?
114. Nobody has said a quantity must be above zero, so a finish listing quantity -2 adds 2 units to the stock.
115. If a pet's vaccine has lapsed for years and the pet gets it again, does it need a new first dose with a booster, or does the normal interval apply?
116. Nobody has said whether `vaccine_id` must name a medicine with `repeat_days`, so a medicine without `repeat_days` can be booked as a vaccine and its `due_on` is null.
117. What happens if a `vaccine_id` refers to a medicine that is not a vaccine (no `repeat_days`)? Refused?
118. Nobody has said a vet can mark days off, so an owner can book a vet who is on holiday.
119. What happens to an appointment that is still `booked` after its start time because the vet never finished it? Does it still count against the owner's limit of 3 booked appointments, and does it still block the vet's diary and the pet's time?
120. Nobody has said a booked appointment whose start has passed must be finished, so it stays booked and counts toward its owner's three.
121. How is a medicine known to be a vaccine: only by having `repeat_days`? Must `repeat_days` always be filled for a vaccine? Should a non-vaccine medicine be refused as `vaccine_id`?
122. Nobody has said how soon the same vaccine may be booked again after a dose, so a pet can be vaccinated again the next day and the stock is used again.
123. If a vaccine is put in the `medicines` list at `finish`, should the call be refused, or should that line be ignored?
124. Nobody has said how soon a vaccine can be repeated, so a pet can book the same vaccine the day after a dose was given.
125. Can a vet finish a cancelled appointment, or finish the same appointment twice?
126. Nobody has said the three-booking limit does not apply to a vet's emergency entry, so a vet can write an emergency for an owner who already has three booked appointments.
127. Are some vaccines only for certain species? Should a vaccine given to the wrong species be refused?
128. Nobody has said whether vaccines are limited by species, so a cat's vaccine can be booked for a dog.
129. Is a pet's "first dose" decided by the doses already recorded when the appointment is booked, or when it is finished? And do vaccines given before the pet joined the clinic (from the paper cards) count, and how are they recorded?
130. Nobody has said a booked appointment whose start has passed becomes missed by itself, so it stays booked and counts toward an owner's limit of three booked appointments.
131. For a finish with `done`, are the note and the medicines list optional? Can a `done` appointment have no medicines?
132. Nobody has said how far back a vet's emergency entry may be dated, so a vet can write an entry dated five years ago.
133. If stock is short when a vet finishes an appointment with medicines, should the finish be refused, or allowed with the stock going negative?
134. Nobody has said a minimum age for a vaccine, so a dose can be given to a pet of any age, including a few days old.
135. Which price is charged for a medicine: the price when the appointment is booked, when it is finished, or the price at the last delivery? When a delivery sets a new price, does it apply to units already in stock?
136. Nobody has said a booked vaccine appointment whose start has passed is closed, so it stays booked, the pet cannot book that vaccine again, and its stock stays taken.
137. If the vet lists a vaccine among the medicines, or lists the same medicine twice, should the request be refused, or should the line be dropped or merged?
138. Nobody has said which days are closed, so an owner can book a visit on Christmas Day 2031.
139. If stock is short when a vaccine is booked, should the booking be refused?
140. Nobody has said whether `until` is required on `GET /vaccines/due`, so a call without it returns every dose ever given.
141. If a vet's visit fee changes after an appointment is booked, which fee is billed: the one at booking or the one at finish?
142. Nobody has said a vet cannot finish a booked appointment before its start, so a vet can finish next week's appointment today as done, which bills it and takes its medicines from stock.
143. Is there a limit on the units of one medicine per visit? Must quantities be whole numbers above zero?
144. Nobody has said a finish cannot come before the start, so a vet can finish an appointment before it starts and its vaccine counts as given at once.
145. Is there a way to remove stock for breakage or expiry, and who may do it?
146. Nobody has said whether a pet with a `booked` appointment for a vaccine still appears in the due list, so its owner is called about a dose that is already booked.
147. What counts toward the owner's debt of more than 20000: the unpaid part of every bill (including missed and late-cancel bills), and is "more than" strict?
148. Nobody has said a cancelled appointment cannot be finished, so a vet can finish a cancelled appointment as done and it creates a bill.
149. If a vet makes a mistake after finishing, or the bill is already paid, how is it corrected: a new bill, a reversal, or a change made by the front desk?
150. Nobody has said a finished appointment cannot be finished again, so a second finish of a done appointment creates a second bill for the owner.
151. If the `repeat_days` of a vaccine is changed later, do the due dates of doses already given change?
152. Nobody has said whether public holidays are closed, so an owner can book an appointment on 25 December.
153. Does a payment of zero or a negative amount get refused? If the front desk types a payment by mistake, how is it corrected, given there are no refunds and no credit?
154. Nobody has said a finished appointment cannot be finished again, so finishing it a second time takes its medicines from stock again and creates a second bill.
155. When a vet cancels an appointment, does the owner get a bill? Does the 24-hour half-fee rule apply to cancellations by the vet?
156. Nobody has said a cancelled appointment cannot be finished, so a vet can finish a cancelled appointment, which then becomes done and is billed.
157. Should a pet whose next dose is already booked still appear on the vaccines-due list?
158. Nobody has said whether `start` must fall on a set minute, so an owner can book an appointment at 09:07.
159. Should an owner see the medicine stock counts in `GET /medicines`, or only the names and prices?
160. Nobody has said a medicine quantity must be above zero, so a finish with quantity -2 adds 2 units to the stock.
161. Can the front desk book, cancel or finish appointments on behalf of owners and vets, for example by phone? The brief lists only owners and vets for those actions.
162. Nobody has said the late-cancellation charge does not apply to a vet's emergency entry, so an owner who cancels one less than 24 hours before its start gets a half-fee bill.
163. For the vaccines-due list, is the "latest dose" the one with the latest `given_on` or the latest `due_on`? What if two doses are given on the same day?
164. Nobody has said how long an `Idempotency-Key` is remembered, so a key used a year ago still returns its old answer and does nothing new.
165. Is the vet's note on an appointment visible to the owner, or is it private to the clinic?
166. Nobody has said stock cannot go below zero when an appointment is finished, so finishing with 5 units of a medicine that has 2 in stock leaves the stock at -3.
167. Can a pet move from one owner to another? If so, what happens to its vaccines and appointments?
168. Nobody has said a late cancellation can happen only once, so a second cancel of a late-cancelled appointment creates a second half-fee bill.
169. Can a pet be moved to another owner? If so, what happens to its future appointments and its unpaid bills?
170. Nobody has said whether an `Idempotency-Key` is tied to the caller, so a second caller who sends the same key gets the first caller's answer.
171. Can a `done` appointment be edited afterwards (the note, the medicine lines, the result), and if so, what happens to the bill and the stock?
172. Nobody has said a vaccine listed in the medicines of a finish is refused, so it is billed as a line and leaves the stock.
173. Which species can a pet have (for example dog and cat only, or any text)?
174. Nobody has said a vet's late cancellation creates a bill, so a vet who cancels less than 24 hours before the start leaves the owner with no bill.
175. Can a pet be marked as deceased or inactive? If so, should it leave the vaccines-due list?
176. Nobody has said whether a `note` is required on a finish, so an appointment can be finished with an empty note.
177. Must a `done` appointment have a note, and can it be finished with no medicines?
178. Nobody has said a vet's late cancellation is charged, so an appointment the vet cancels one hour before its start produces no bill.
179. Can an owner have two pets with the same name? Can the clinic have two medicines with the same name?
180. Nobody has said a bill can be corrected or voided, so a bill made by mistake stays open and nothing can lower it.
181. Can a wrongly entered record (pet name, species, owner, note, medicine lines) be corrected after it was made, and who may correct it?
182. Nobody has said whether a person's `name` must be filled in, so an owner or vet can be created with an empty name.
183. Is a medicine quantity of zero or below allowed in `finish`, and is there a maximum per line?
184. Nobody has said a payment must be above zero, so a payment of -5000 is accepted and raises the amount the bill still owes.
185. Are refunds ever given, for example when a paid bill is later undone? If so, how are they recorded, given that we keep no credit?
186. Nobody has said a payment must be above zero, so a payment of -5000 is accepted, raises what the bill owes, and reopens a paid bill.
187. If a bill is already paid and the finished appointment was wrong, how should the difference be handled, given that the system keeps no credit?
188. Nobody has said whether pet names must be unique for an owner, so an owner can register two pets with the same name.
189. Should the due-vaccine list still show a pet whose next dose already has a `booked` appointment?
190. Nobody has said a bill can be voided or corrected, and no call does it, so a bill created from a wrong finish stays open and must be paid.
191. Is a payment of zero or less refused?
192. Nobody has said how long an Idempotency-Key is kept, so a key sent again a year later still gets the first answer.
193. Should the front desk (admin) be able to book, cancel or register pets on behalf of owners who call or come in, or only owners and vets?
194. Nobody has said how many pets an owner may register, so an owner can register any number.
195. For the 90-day rule, is a start exactly 90 days ahead still allowed, and is the count from the day of booking or from the exact moment?
196. Nobody has said the stock of a medicine is hidden from owners, so an owner sees the stock count of every medicine.
197. Is the 90-day limit counted from the moment of booking? Is an appointment exactly 90 days ahead allowed?
198. Nobody has said a refused first call releases its Idempotency-Key, so the same key sent again after the slot is free is still refused.
199. When a vet leaves the clinic, what happens to their future appointments, and should their key be switched off?
200. Nobody has said which species are accepted, so a pet can be registered with any species, including a blank one.
201. Should the 2-hour rule and the 90-day rule use the booking time of the call, or the time of the request as it arrives?
202. Nobody has said a vet's note is hidden from owners, so an owner reads the note the vet wrote on their pet's appointment.
203. Is the 2-hour notice counted from the moment of booking? Is a booking exactly 2 hours before the start allowed?
204. Nobody has said what GET /appointments returns without a day, so it returns every appointment the caller can see.
205. If an owner or vet loses their key, who reissues it, and should the old key stop working at once?
206. Nobody has said whether a vet's `visit_minor` must be above zero, so a vet can be created with a fee of 0 or less.
207. Can a vet or an owner be deactivated when they leave, and what happens to their future appointments, their unpaid bills and their api key?
208. Nobody has said a vet sees only the due doses of their own patients, so a vet sees the due vaccines of every pet in the clinic.
209. Should a vet see the bills of their own finished appointments, or only the owners and the front desk?
210. Nobody has said which medicine fields an owner may see, so an owner sees the stock and price of every medicine.
211. Must a `note` be given when a vet finishes an appointment as `done`?
212. Nobody has said whether a vet who has left the clinic can be deactivated, so that vet's `api_key` keeps working and they can still book, cancel and finish appointments.
213. If an owner loses their `api_key`, how is a new one issued, and does the old one stop working at once?
214. Nobody has said a due dose leaves the list once the pet has a booked appointment for that vaccine, so the owner is still called about a dose that is already booked.
215. When two vaccines due on the same day belong to pets with the same name, which one comes first?
216. Nobody has said the due list leaves out doses already booked, so a pet with a booked appointment for its due vaccine still appears in the list.
217. In what order should appointments on a day, and bills, be listed?
218. Nobody has said whether an `api_key` can be changed or revoked, so a leaked key works for ever.
219. Can a pet move to another owner (sold or rehomed), can two owners share one pet, and how is a dead pet recorded?
220. Nobody has said the due list needs an until, so GET /vaccines/due with no until lists every dose due on any day, years ahead included.
221. In what order should appointments within the same day, bills, and a pet's vaccines be listed when their times are equal?
222. Nobody has said whether an `api_key` can be read again after creation, so a lost key cannot be recovered.
223. Can a medicine be retired or removed from the list, and may two medicines have the same name?
224. Nobody has said where owners' phone numbers or emails are kept, so the due list gives an owner_id and nothing that lets the clinic call the owner.
225. Can a medicine be retired (taken off sale) while stock is left, and should its vaccines still be listed as due?
226. Nobody has said whether a medicine can be taken off sale, so one entered by mistake stays on the list and can be sold.
227. When a vet leaves the clinic, or an owner loses their key, who gives a new key, and what happens to the appointments that are still booked?
228. Nobody has said a missed result cannot list medicines, so a finish with result missed that lists 2 units of a medicine takes those units out of stock.
229. Should an owner be able to see the appointments of their pets that a vet wrote as emergencies, or only the ones the owner booked?
230. Nobody has said whether `GET /appointments` without `day` is refused, so it returns every appointment ever made.
231. Should a half-fee cancellation bill include the vaccine line when the vaccine appointment is cancelled, or should the vaccine be returned to stock with no charge?
