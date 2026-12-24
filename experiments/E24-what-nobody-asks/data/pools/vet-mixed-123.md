1. How long is a standard appointment (the time from start to end), and does it depend on the vet or the kind of visit, or may the owner choose it?
2. Nobody has said a vet's visit fee can be changed, and no endpoint changes it, so a vet's fee stays at the amount they were created with.
3. How long does a standard appointment last, and does the length depend on the kind of visit or on the vet?
4. Nobody has said a name must contain any letters, so the service creates a person with an empty name.
5. How long does an appointment last, and does the length depend on the vet or on the kind of visit? The brief gives no length, so we cannot set `end` or check that the appointment fits between 09:00 and 18:00.
6. Nobody has said how many pets an owner may register, so an owner can register any number of pets.
7. Are the Monday to Friday days and the 09:00 to 18:00 hours in UTC, or in the clinic's local time, and how should the clock change for summer time affect them?
8. Nobody has said a vet who leaves the clinic loses access, so that vet's `api_key` keeps working and can still finish appointments in their diary.
9. Are the clinic hours (09:00 to 18:00) and the Monday-to-Friday rule meant in UTC, as the API times are, or in local clinic time, and does the answer change when the clocks change?
10. Nobody has said names must be unique, so two owners both called "Ana Lopez" are created as two different people.
11. Did you enter the doses already on the paper cards, and if so, does a dose on an old card count as the first dose, so that the next one gets the 28-day booster instead of the normal repeat?
12. Nobody has said which species are allowed, so a pet can be registered as any word, such as "dragon".
13. Is the clinic closed on any public holidays or other days, and if so, can owners still book on those days?
14. Nobody has said a visit fee must be above zero, so a vet created with `visit_minor` of 0 or -4000 is accepted.
15. On which days is the clinic closed (public holidays, Christmas period, vets' days off), so that owners cannot book those days?
16. Nobody has said a vet's visit_minor must be above zero, so the service creates a vet with visit_minor -4000 and bills that negative fee.
17. May a vaccine be booked before its `due_on`, for example to catch up or to book a booster early?
18. Nobody has said what happens to a pet that dies or changes owner, so it stays with its owner forever.
19. Can a vet block time off for holidays, sickness or training, and if so, what happens to appointments already booked in that time?
20. Nobody has said an owner's key can be replaced, so an owner who loses their `api_key` cannot get a new one.
21. After the first dose of a vaccine and its 28-day booster, when is the next dose due: `repeat_days` after the booster, or `repeat_days` after the first dose?
22. Nobody has said a vet must have a visit_minor, so the service creates a vet without one with a null fee.
23. Are some medicines only for certain species, for example a dog vaccine that must never go to a cat? If so, which ones, and should a booking for a pet of the wrong species be refused?
24. Nobody has said a visit fee is required for a vet, so a vet created without visit_minor has a null fee, and a bill for their visit has no fee.
25. When a vet writes an emergency over a time that already has a booked appointment in their diary, is the emergency refused, or is the booked appointment moved or cancelled, and who is told?
26. Nobody has said a key can be revoked, so a stolen owner key works for ever.
27. For pets that already had doses on paper cards, should those past doses be loaded so that their next due dates are known?
28. Nobody has said a person can be deactivated, so a vet who has left the clinic keeps their api_key and can still finish appointments in their diary.
29. Which species can be registered for a pet: any text, or a fixed list such as dog, cat and rabbit?
30. Nobody has said a visit fee must be above zero, so a vet created with visit_minor -4000 lowers every bill for their visits.
31. Do the owner booking rules (2 hours' notice and the 90-day limit) apply to appointments a vet writes, or only the vet's freedom to write at any time?
32. Nobody has said a name must be filled in, so an owner created with an empty name is accepted.
33. Is the booster a separate visit that the owner must book for the same vaccine, and what happens to the due date if the booster is never booked?
34. Nobody has said an api_key can be replaced, so a person who loses their key has no way to get a new one.
35. If the `repeat_days` of a vaccine is changed later, do the due dates of doses already given change too?
36. Nobody has said a medicine's price must be above zero, so a medicine created with price_minor 0 is billed at 0 on every line.
37. Does the limit of 3 booked appointments apply to a vet's emergency bookings, or only to bookings made by owners?
38. Nobody has said which species are allowed, so a pet registered as `dragon` is accepted.
39. Can a vaccine be booked before its `due_on`, for example an early dose or a second booking of the same vaccine within days?
40. Nobody has said species must come from a list, so the service accepts a pet with the species "spaceship".
41. Should a pet with a `booked` appointment for a vaccine still appear on the vaccines-due list for that vaccine?
42. Nobody has said a medicine's stock cannot start below zero, so a medicine created with stock -5 is accepted with -5 units.
43. When a vet writes an emergency after it has happened, should it start as booked and then be finished, or be recorded straight as done, and must the vaccine and stock checks still pass?
44. Nobody has said vaccines belong to a species, so a cat can be booked for a dog vaccine.
45. Can any vaccine be given to any species, or is each vaccine for particular species?
46. Nobody has said a pet can be marked dead or as having left, so the service still books appointments for a dead pet.
47. Can a pet that has died or moved away be taken off the call list, and how is that recorded?
48. Nobody has said a delivery must add units, so a delivery of -5 units lowers the stock by 5.
49. May a vet finish an appointment before its start time, and when exactly may a vet mark it as missed?
50. Nobody has said a pet can be marked as dead, so a pet that has died stays on its owner's list and on the vaccine call list.
51. Is every medicine with a `repeat_days` a vaccine, and can a vaccine be a single dose with no repeat?
52. Nobody has said an owner can have a maximum number of pets, so one owner can register any number of pets.
53. Can a pet pass to another owner (sold, adopted, or a second owner), and how should that be recorded?
54. Nobody has said which price a bill line takes, so it takes the medicine's price at the moment of the finish, even for stock delivered earlier at another price.
55. May a vet cancel an appointment with less than 24 hours' notice, and if so, should the owner get any bill or fee for it?
56. Nobody has said which fields an owner may see, so an owner calling `GET /medicines` sees the stock count of every medicine.
57. When a medicine or vaccine is used, should its line on the bill use the price at the time of booking or the price at the time the vet finishes the appointment?
58. Nobody has said pet names must be unique for an owner, so an owner can register two pets both called "Max".
59. Which price applies to a medicine used in an appointment: the price when the appointment was booked, when it was finished, or the price of the latest delivery? Does a new delivery price apply to units already in stock?
60. Nobody has said medicine names must be unique, so two medicines with the same name are both listed.
61. What counts toward the owner's debt limit of 20000: the unpaid part of open bills (total minus paid), and is VAT included?
62. Nobody has said the appointment note is for vets only, so an owner sees the vet's note, such as "Ear infection", in the day list.
63. An owner cancels exactly 24 hours before the start: is that a half-fee bill or no bill?
64. Nobody has said a medicine's price_minor or stock cannot be negative, so the service creates a medicine with stock -5.
65. If a medicine has too little stock when a vet finishes an appointment, is the finish refused, or may the stock go below zero?
66. Nobody has said vaccine_id must name a vaccine, so a medicine without repeat_days can be booked as a vaccine, leaves stock, and gets a null due_on.
67. Does a booked appointment whose start has passed, but which was never finished, still count toward the owner's limit of 3 bookings?
68. Nobody has said `vaccine_id` must name a vaccine, so a plain medicine can be booked as a vaccine and its dose is stored with no `due_on`.
69. When a vet cancels an appointment, can that ever create a bill for the owner, for example after a short-notice cancellation by the vet?
70. Nobody has said repeat_days must be above zero, so a vaccine with repeat_days 0 gets a due_on on the same day as its given_on.
71. If a vaccine has no stock when an owner or vet books it, is the booking refused?
72. Nobody has said a vaccine can only be given when it is due, so a dose booked months early is given, and its due_on is counted from that early day.
73. Should a missed appointment still block the vet's diary and the pet's time, or should that slot become free again?
74. Nobody has said a vaccine's `repeat_days` must be above zero, so a vaccine with `repeat_days` of 0 gets a `due_on` equal to its `given_on`.
75. In "owes us more than 20000 in total", does "owes" mean the unpaid part of all open bills, and is 20000 in cents?
76. Nobody has said only a medicine with repeat_days can be used as a vaccine, so a plain medicine booked as vaccine_id is accepted and its dose gets a null due_on.
77. If a vet lists a vaccine in the `medicines` of a finish, should the request be refused or the vaccine ignored? If the same medicine is listed twice, should the request be refused or the two lines combined?
78. Nobody has said a vaccine cannot be booked when its stock is 0, so the booking is accepted and the stock goes to -1.
79. Can a vet's visit fee be changed, and if so, does an appointment bill at the fee in force when it was booked or when it was finished?
80. Nobody has said stock cannot fall below zero when a vaccine is booked, so a vaccine booked with stock 0 takes the stock to -1.
81. Can an owner who is over the 20000 limit still cancel their existing appointments?
82. Nobody has said the units in a delivery must be above zero, so a delivery of -10 units lowers the stock.
83. When a booked appointment's start passes and no vet has finished it, should it become `missed` automatically, or stay `booked` until someone marks it?
84. Nobody has said stock may not go below zero at a finish, so a finish that uses more units than are in stock leaves the stock negative.
85. Which price is used for a medicine line on a bill: the price when the appointment was booked, when it was finished, or the price of the units used? Does a new delivery price apply to units already in stock?
86. Nobody has said stock cannot fall below zero when an appointment is finished, so finishing with 2 units of a medicine that has 0 left leaves the stock at -2.
87. Should an appointment still marked `booked` after its start time has passed, and never finished, count toward the limit of 3 and block the pet from another booking?
88. Nobody has said which price a bill uses, so the service uses the price in force when the appointment is finished, even if it was booked before a price change.
89. Does a `booked` appointment whose start has already passed, but which no vet has finished, still count towards the owner's limit of 3 `booked` appointments?
90. Nobody has said what happens when a finish lists the same medicine twice, so both lines are billed and both quantities leave stock.
91. If stock of a medicine is too low when a vet finishes an appointment, should the finish be refused, or may stock go below zero?
92. Nobody has said a `quantity` must be above zero, so a finish with a quantity of -1 is accepted and adds a unit to the stock.
93. Can a vet finish an appointment before its start time, and if not, from what exact moment can it be finished?
94. Nobody has said medicines expire, so the service counts and sells units from a delivery made years ago.
95. Does an emergency that a vet writes for an owner count towards that owner's limit of 3 `booked` appointments?
96. Nobody has said a finish may not list a vaccine among its medicines, so the vaccine is billed as a medicine line, leaves stock, and is not recorded as given.
97. If the stock of a vaccine is zero when an owner or vet tries to book it, should the booking be refused?
98. Nobody has said a delivery must add units, so a delivery of 0 or negative units is accepted.
99. From what moment may a vet mark an appointment `missed`?
100. Nobody has said vet_id must belong to a vet, so an owner can book an appointment with another owner's id as the vet.
101. Which fee applies to a visit: the vet's fee when the appointment was booked, or the fee when it is finished or cancelled? If a vet's fee changes, do open bills change?
102. Nobody has said a quantity must be above zero, so a finish with quantity -2 adds a negative line that lowers the bill.
103. If a vet sends a vaccine in the medicines list, or the same medicine twice, should the finish be refused or should the quantities be merged?
104. Nobody has said a medicine can be retired, so a medicine no longer sold stays bookable and billable.
105. Can a finished appointment (`done` or `missed`) be corrected later, for example a wrong medicine quantity, or `done` recorded in place of `missed`, and who may do it?
106. Nobody has said a vet can only write in their own diary, so a vet can book an appointment in another vet's diary at any free time.
107. May a vet finish an appointment before its `start`, or mark it `missed` before its `start`?
108. Nobody has said a missed finish cannot carry medicines, so medicines sent with it leave stock but are not billed.
109. Can the repeat_days of a vaccine be changed later, and if so, do due dates already set change with it?
110. Nobody has said a vaccine cannot be given again before it is due, so a pet can get the same vaccine every week.
111. Can a bill be corrected or cancelled after it is created, and if so, how are refunds handled?
112. Nobody has said a vaccine must be in stock to be booked, so the service books a vaccine with stock 0 and its stock becomes -1.
113. May a vet correct a finished appointment (its result, note or medicines) afterwards? If so, what happens to its stock and its bill?
114. Nobody has said a finish cannot come before the start, so a vet can finish a booked appointment that has not begun, and it is billed at once.
115. Can a medicine be removed or retired, and can the front desk write off units (for example expired or broken ones), not only add units?
116. Nobody has said a booked vaccine removes the pet from the call list, so a pet whose dose is booked for next week is still called.
117. When a vet's `visit_minor` changes, do appointments already booked use the new fee or the fee at the time of booking?
118. Nobody has said a vaccine can only be booked when the pet is due for it, so a pet given a dose yesterday can book the same vaccine today.
119. If a bill is issued by mistake (wrong medicine, wrong fee, wrong owner), how is it corrected: voided, changed, or refunded, and who may do it?
120. Nobody has said a finished appointment cannot be finished again, so a second finish creates a second bill and takes its medicines again.
121. Should owners and vets see the stock count and prices of medicines, or only their names?
122. Nobody has said which contact details an owner has, so the call list gives only the `owner_id` and no phone number.
123. If a medicine has less stock than the quantity a vet records at finish, should the finish be refused or may the stock go negative?
124. Nobody has said a booked appointment becomes missed when its start passes, so a booked appointment from last month stays booked, still blocks the pet and vet times, and counts toward the owner's limit of 3 booked appointments.
125. When an owner cancels less than 24 hours before the `start`, is the half-fee bill created at once, and does the owner pay it like any other bill?
126. Nobody has said a cancelled appointment cannot be finished, so a cancelled one can be finished as done and billed, and its vaccine is given although it had already gone back to stock.
127. Are vaccines limited to certain species, and which species may a pet be registered as?
128. Nobody has said paper vaccine cards are entered here, so the first dose entered here gets a 28-day booster date even when the pet was vaccinated before on paper.
129. If a vaccine has no stock left, should it still be possible to book an appointment for it?
130. Nobody has said a vet can finish only after the start, so a vet can finish an appointment next week as done today.
131. When a vet cancels an appointment, does the owner get a bill, and at what fee?
132. Nobody has said what a vet's cancellation costs the owner, so a vet who cancels an hour before the start creates no bill.
133. Our paper cards hold past vaccines. Must those past doses be entered into the new system, and who enters them?
134. Nobody has said `vet_id` must name a vet, so an owner can book an appointment with another owner's id as the vet.
135. How are stock counts corrected for breakages, miscounts and returns, and who may make those corrections?
136. Nobody has said a finished appointment cannot be finished again, so a second finish uses the medicines again and creates a second bill.
137. Does the 21% VAT also apply to the half-fee cancellation bill and to the whole-fee missed bill?
138. Nobody has said how long a vaccines-due list reaches when `until` is left out, so every pet's latest dose is listed with no day limit.
139. When an earlier dose is entered after a later one, does the earlier dose become the first dose with the 28-day booster, and do the due dates of the other doses change?
140. Nobody has said how far back a vet can write an emergency, so an emergency dated 2029 is accepted and its vaccine dose appears in the pet's history with that date.
141. Do medicines and vaccines have expiry dates, and should expired stock be refused?
142. Nobody has said a cancelled appointment cannot be finished, so a vet can finish it as done, bill the owner for it, and its vaccine, already returned to stock, is given.
143. For the limit of 20000, is the owner's debt the sum of `total_minor` minus `paid_minor` over all open bills, including missed and cancellation bills?
144. Nobody has said how long an appointment lasts, so `end` is set to the same moment as `start`.
145. May a vaccine be booked before it is due, or again while a pet already has a recent dose of it?
146. Nobody has said whether the 3-booking limit applies to a vet's emergency, so a vet can write a fourth booking for an owner who already has 3.
147. Should the front desk (admin key) be able to book and cancel appointments on behalf of owners who phone in?
148. Nobody has said a cancelled appointment cannot be cancelled again, so a second cancel returns the vaccine to stock a second time.
149. May an owner who is over the 20000 limit still cancel their own appointments?
150. Nobody has said a day is needed for the appointments list, so a call without `day` returns every appointment ever made.
151. Should a pet with a booked future appointment for a vaccine still appear in the vaccines-due list for that vaccine?
152. Nobody has said how long an appointment lasts, so `end` is the same as `start`, and a vet can have any number of appointments at the same minute.
153. Should a vet be able to open the record of any pet in the clinic, or only of pets they have booked or treated?
154. Nobody has said a medicine quantity must be above zero, so a finish with quantity 0 or -2 adds a bill line with that quantity.
155. Are the business hours 09:00 to 18:00 in the clinic's local time or in UTC, and do they move with summer time?
156. Nobody has said which days the clinic is closed, so an owner can book an appointment on 25 December.
157. Can a pet change owner, for example when it is sold or rehomed, and what happens to its past bills and vaccine history?
158. Nobody has said public holidays are closed, so an owner can book an appointment on 25 December at 10:00.
159. Should an owner be able to book exactly 2 hours before the start, or must it be more than 2 hours?
160. Nobody has said result must be "done" or "missed", so a finish with result "maybe" is accepted and the appointment gets the status "maybe".
161. Which days is the clinic closed besides weekends (public holidays, closing weeks), and may owners book on those days?
162. Nobody has said a vet writing an emergency must use their own id, so one vet can write an emergency into another vet's diary.
163. How is a pet that has died closed: may it still be booked, and should it leave the vaccines-due list?
164. Nobody has said a finished appointment's `start` must have passed, so a vet can finish next week's booking as `done` and its medicines leave the stock now.
165. Is the 90-day limit measured as 90 times 24 hours from the moment of booking, or as a calendar date 90 days later?
166. Nobody has said stock cannot go below zero when medicines are used, so a finish using 3 units of a medicine with 1 in stock leaves the stock at -2.
167. Is the 90-day limit counted to the exact time of the `start`, or in calendar days?
168. Nobody has said the limit of 3 booked appointments applies to a vet's emergency entries, so a vet can write a fourth appointment for an owner who already has 3.
169. When a vet leaves the clinic, what happens to their future appointments, and should their key stop working at once?
170. Nobody has said a finished appointment cannot be finished again, so a second finish takes the medicine stock again and creates a second bill.
171. Should owners with repeated `missed` appointments be restricted from booking, and if so, after how many?
172. Nobody has said a vet's late cancellation is charged, so a vet who cancels an appointment 2 hours before its start creates no bill.
173. Should a `missed` or `done` appointment still block a pet's or a vet's time for a new appointment that overlaps it, or only `booked` appointments do?
174. Nobody has said what happens to a booked appointment whose start has passed without a finish, so it stays booked, cannot be cancelled, still blocks its pet and vet, and counts toward the owner's limit of 3.
175. When an owner leaves the clinic or asks to be removed, what happens to their pets' future appointments and their unpaid bills?
176. Nobody has said a booked appointment must be closed once its start has passed, so one the vet never finishes stays `booked` and counts against the owner's limit of 3.
177. Is a vet's emergency entry allowed for a start many weeks or months in the past, and is there any limit?
178. Nobody has said clinic holidays are closed, so an owner can book an appointment on 25 December.
179. Should the front desk (admin) be able to book, cancel and finish appointments for owners and vets, or only see them?
180. Nobody has said a payment must be above zero, so a payment of 0 is recorded as a payment.
181. If a vet made a mistake on a finished appointment (wrong medicine, wrong quantity or wrong note), how is the bill corrected, and may a bill be voided and reissued?
182. Nobody has said a vet's cancellation creates a bill, so a vet who cancels an hour before the start creates no bill.
183. Is `species` free text, or a fixed list of the animals the clinic accepts?
184. Nobody has said a payment must be above zero, so a payment of -5000 is accepted and raises what the owner owes.
185. May a vet write an emergency for any pet of any owner, or only for pets the vet has treated or whose owner the vet knows?
186. Nobody has said a payment cannot be negative, so a payment of -5000 is accepted and lowers paid_minor, which can turn a paid bill back to open.
187. If a payment or bill correction leaves an owner overpaid, how should the money be returned, since the clinic keeps no credit?
188. Nobody has said a bill with a total of 0 is paid, so a bill for 0 stays `open` for ever.
189. Can a pet change owner (rehoming, sale), and what happens to its appointments and vaccines then?
190. Nobody has said a bill with a total of 0 is closed, so the bill stays open for ever.
191. May a vet mark themselves unavailable for a day, and what happens to that vet's `booked` appointments on that day?
192. Nobody has said two payments sent at the same moment are checked one after the other, so both can pass against the same balance and overpay the bill.
193. Must the existing appointments in the paper diary and the existing unpaid balances from paper bills be brought into the system, or do we start empty?
194. Nobody has said a bill can be written off, so an unpaid bill from years ago keeps its owner above 20000 and blocks booking.
195. When a pet dies, should it leave the vaccines-due list and be removed from its future appointments?
196. Nobody has said day is required on GET /appointments, so a call without day returns every appointment the caller can see.
197. When a vet leaves the clinic, what happens to their future appointments and their diary?
198. Nobody has said a payment entered by mistake can be undone, so it stays in paid_minor.
199. Should the front desk be able to book, cancel or register a pet on behalf of an owner who calls or comes in, or must owners always do it themselves?
200. Nobody has said a payment must be above zero, so a payment of -5000 is accepted, lowers `paid_minor`, and reopens a paid bill.
201. When a vet leaves the clinic, what happens to their future appointments and their key?
202. Nobody has said until is required on GET /vaccines/due, so a call without until returns every due dose, including those due in 2040.
203. May a payment of zero be accepted, or is every payment above zero?
204. Nobody has said a wrong bill can be corrected or cancelled, so it stays as it is and its total stays in the owner's debt.
205. Can a vet also be an owner, with their own pets booked and billed like any other owner's?
206. Nobody has said a payment can be undone, so a payment entered by mistake stays on the bill and no endpoint reverses it.
207. Should owners see medicine stock counts, or only names and prices?
208. Nobody has said a vet sees only the due vaccines of their own patients, so a vet sees the due doses of every pet.
209. When the VAT rate changes, do bills already made keep their old rate?
210. Nobody has said an Idempotency-Key is required, so a payment sent without one is recorded every time it is sent.
211. May any vet see the full record of any pet, including pets they never treated, or only pets they have treated or have appointments for?
212. Nobody has said an `Idempotency-Key` belongs to one caller, so a second owner who sends the same key and body gets the first owner's appointment back.
213. Should a dose whose pet already has a `booked` appointment for that vaccine still appear in the vaccines-due list?
214. Nobody has said Idempotency-Key is kept per caller, so an owner who sends a key already used by another owner gets that other owner's first answer.
215. Must medicine names be unique?
216. Nobody has said how long an Idempotency-Key is remembered, so a key reused a year later returns the old answer and does nothing new.
217. In the vaccines-due list, what order should pets with the same name and the same `due_on` day take?
218. Nobody has said how long an `Idempotency-Key` is remembered, so a key is kept for ever.
219. Should a vet be able to register a pet for an owner, or only the owner and the front desk?
220. Nobody has said Idempotency-Key expires, so the service remembers every key for ever and a repeated booking with an old key returns the old answer and creates nothing new.
221. Should the existing paper diary, bills and money owed be loaded at go-live, or does the system start empty?
222. Nobody has said keys are kept per caller, so an owner who sends a key another owner used gets that owner's answer.
223. Nobody has said a refused call keeps its key, so a booking refused for an overlap is refused again when retried with the same key after the slot is free.
224. Nobody has said a medicine can be removed or set to unavailable, so a medicine with stock 0 still appears in GET /medicines and can still be used in a finish.
225. Nobody has said a refused call's key is not kept, so a retry with the same key gets the same refusal even after the slot is free.
226. Nobody has said the header is required on payments and bookings, so a payment sent without an `Idempotency-Key` is recorded, and a repeat of that call records it again.
227. Nobody has said a finish or cancel can carry an Idempotency-Key, so a repeated finish or cancel after a dropped connection is applied again.
228. Nobody has said how a lost api_key is replaced, so no new key is issued and the lost key keeps working for whoever holds it.
229. Nobody has said which order the appointments of a day come in, so the day list comes in whatever order the database returns.
230. Nobody has said an api_key stops working when a vet leaves, so the vet keeps seeing and finishing appointments in their diary.
