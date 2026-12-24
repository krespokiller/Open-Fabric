1. The 20:00 pay bonus, the Sunday closing, the "day" limits (2 lessons per student, 6 per instructor) and the 17-year rule all work on UTC times in the brief. Do you mean the school's local clock instead, and if so which time zone, including daylight saving?
2. Nobody has said a rule for an instructor's name, so an instructor created with an empty name is accepted and returned with `""` as the name.
3. When an instructor or the back office cancels a lesson, is the credit always given back, even if the cancellation is less than 24 hours before the start?
4. Nobody has said a student's birth date must be in the past, so a student born in 2040 is created and cannot take a lesson until 2057.
5. When a lesson is marked `missed`, is its credit refunded, or is the credit lost?
6. Nobody has said how many credits a student may hold, so a student can buy 40 lessons again and again and hold any number of credits.
7. When the 25% evening bonus or the half pay for a missed lesson gives a fraction of a cent, how is it rounded: per lesson or per month, and up, down or half up?
8. Nobody has said a lowest hourly rate, so an instructor created with `hourly_minor` 0 or a negative number is accepted, and their lessons pay nothing or less.
9. If a student cancels a lesson after it has already started, does the student lose the credit, and is that cancellation allowed at all?
10. Nobody has said two students cannot have the same name and birth date, so creating the same person twice makes two records, each with its own credits and key.
11. Which booking rules can the back office override? For example: the 17-year age rule, the gearbox match, the 2-lessons-a-day limit, the 6-lessons-a-day limit, the 10 done lessons needed for an exam, the 7-day exam notice, and the credit balance.
12. Nobody has said whether a student who has passed may buy credits, so a purchase for a passed student is accepted.
13. When an instructor marks a lesson `missed`, does the student's credit stay spent, or is it given back?
14. Nobody has said names must be unique, so two students with the same name and birth date are two separate students with separate credits.
15. When a lesson is marked `missed`, does the student keep the credit as spent, or is it given back?
16. Nobody has said an hourly rate has a lowest or highest value, so an instructor created with hourly_minor 0 is paid nothing for a done lesson.
17. When a student passes, should the credits for their unstarted lessons come back in full, even when a lesson is less than 24 hours away?
18. Nobody has said that a purchase can be undone, so a wrong purchase stays on the student's account.
19. If an instructor never marks a booked lesson after it ends, does it stay `booked` forever, become `missed` automatically, or pay nothing? Is there a deadline for marking?
20. Nobody has said a birth date cannot be in the future, so a student created with birth date 2040-01-01 is accepted and can never take a lesson.
21. When a student fails an exam, are the 2 credits given back or kept?
22. Nobody has said an instructor's rate can be corrected, and no endpoint changes it, so a mistyped rate stays and every later report pays with it.
23. When a 25% bonus or a half-pay for `missed` gives a fraction of a cent, should it round up, down, or to the nearest cent? Is the rounding done per lesson or per instructor per month?
24. Nobody has said whether a student may change gearbox, so a student created as manual stays manual.
25. When an instructor cancels a lesson, its hour is not free again. Should that hour stay unbookable for good, be offered again for a different lesson, or stay closed until the instructor opens it again? Should the student get anything beyond the returned credit?
26. Nobody has said whether a student's gearbox can change, and no endpoint changes it, so a student who switches gearbox stays with the old one.
27. When a student passes, do the hours of their cancelled lessons that had not started become free again?
28. Nobody has said a student's gearbox can be changed, so a student created with the wrong gearbox keeps it.
29. When an instructor cancels a lesson, the hour is not free again. Should that hour stay blocked for good, and how is it ever released?
30. Nobody has said how a lost api_key is replaced, so a holder who loses the key has no way to get a new one.
31. For each of these, does a back-office booking skip the rule: enough credits, 2 hours' notice, the 17-year minimum, the gearbox match, the 2-lessons-a-day limit for the student, the 6-lessons-a-day limit for the instructor, the 3-missed block, and the block on a passed student?
32. Nobody has said an instructor's rate can change, and no endpoint changes it, so a mistyped `hourly_minor` stays until someone edits the database.
33. Which lesson statuses count toward the 2-lessons-per-day limit for a student and the 6-lessons-per-day limit for an instructor: only `booked`, `done` and `missed`, or also `cancelled`?
34. Nobody has said a lost or leaked api_key can be replaced or switched off, so it works for that person forever.
35. When a student passes, which lessons count as "not started yet": only `booked` lessons with a start in the future, or also `booked` lessons whose start has passed but which have not been marked?
36. Nobody has said a minimum age for creating a student, so a student born yesterday is created.
37. Do cancelled lessons and missed lessons count toward the 2-lessons-a-day limit for a student and the 6-lessons-a-day limit for an instructor, or only lessons that are still `booked` or `done`?
38. Nobody has said what happens to a lost `api_key`, and no endpoint issues a new one, so the person who lost it cannot call the service again.
39. Apart from the 2-hour notice, which rules does the back office skip when booking: the credit check, the gearbox match, the age limit, the free-hour and no-overlap checks, the daily limits, and the 3-missed block?
40. Nobody has said an instructor who leaves the school loses their key, so they can still call the service and their open hours still show as free.
41. A lesson has ended but the instructor never marks it. Is there a deadline after which it becomes `missed`, or does it stay `booked` forever? Does it pay anything or count toward the 3-missed limit?
42. Nobody has said that an instructor's hourly rate must be above zero, so an instructor created at 0 cents an hour is paid 0 for every lesson.
43. When the back office cancels a lesson for a student, does the 24-hour rule count it as the student cancelling (credit lost if under 24 hours) or as somebody else cancelling (credit returned)?
44. Nobody has said a purchase must be paid before its credits are added, so the credits are added as soon as the purchase call is made, paid or not.
45. When the back office types in a past lesson, must its hour fall inside an opening that existed at that time, or can it be entered with no opening at all?
46. Nobody has said an instructor may read only the students they teach, so any instructor can read the birth date and exam results of any student.
47. Can the back office mark a lesson on the instructor's behalf, for example when the instructor forgets?
48. Nobody has said that an instructor's hourly rate cannot be negative, so an instructor created at -1800 cents an hour gets negative pay in the report.
49. Can a booked lesson be cancelled after its start time has passed? If yes, which credit rule applies?
50. Nobody has said a student who has passed cannot buy lessons, so a passed student can still buy lessons and get credits.
51. Once an instructor cancels a lesson, should that hour stay unbookable for good, or can the instructor make it bookable again?
52. Nobody has said a purchase is refused once the student has passed, so a student who has passed can still buy credits.
53. Can a student cancel a lesson that is still `booked` after its start time has passed? If so, is the credit lost?
54. Nobody has said whether an opening can be removed or changed, so a wrong opening stays and its free hours stay bookable.
55. Students must book at least 2 hours before the start. Is a booking made exactly 2 hours before the start allowed?
56. Nobody has said how many purchases one student may make, so a student can buy 40 lessons 100 times and hold 4000 credits.
57. If an instructor's `hourly_minor` changes, does a lesson pay the rate in force when it took place, or the current rate when the report is run?
58. Nobody has said there is a limit on how many credits a student may hold, so one student can buy 40 lessons ten times and hold 400 credits.
59. Does a cancelled lesson count toward a student's limit of 2 lessons in one day?
60. Nobody has said that an opening must end after it starts, so an opening that ends before it starts is stored and gives no free hours.
61. Exams must be booked at least 7 days before their day. Is an exam booked exactly 7 days before its day allowed, and is the count in calendar days or in 24-hour periods?
62. Nobody has said how cents are rounded, so a done lesson at 1801 an hour, starting at 20:00, pays 2251 (2251.25 rounded down).
63. When pay has a fraction of a cent (for example an odd hourly rate with the 25% bonus or the half pay for a missed lesson), how is it rounded, and is the rounding done per lesson or on the monthly total?
64. Nobody has said a repeated purchase request is recognised, so a retry adds the lessons and the price twice.
65. Does a cancelled lesson count toward an instructor's limit of 6 lessons in one day? Do `missed` lessons count as well as `done` ones?
66. Nobody has said what happens to a booked lesson when an instructor adds an opening over it, so the lesson stays booked.
67. If a booked exam's day passes with no result entered, does the student stay blocked from booking another exam? Can the back office cancel or void that exam?
68. Nobody has said openings can be deleted, and no endpoint deletes one, so an instructor who is ill cannot take back hours they opened.
69. Does a lesson that has ended but was never marked pay anything, and is there a deadline for the instructor to mark it?
70. Nobody has said an opening can be removed, so an instructor who types an opening by mistake cannot remove it and students can book the hours in it.
71. Does the rule "nobody takes a lesson before they turn 17" also apply to exams?
72. Nobody has said which cancelled lessons count toward the 2-a-day and 6-a-day limits, so a cancelled lesson does not count toward either.
73. When a student passes, are their lessons that have not started yet cancelled at the moment the result is entered, and are their freed hours free to book again?
74. Nobody has said openings may not fall on public holidays, so an opening on 2026-12-25 is accepted and its free hours can be booked.
75. For a missed lesson that starts at 20:00 or later, is the half pay taken from the amount after the 25% bonus?
76. Nobody has said how far ahead openings may be made, so an instructor can open hours in 2099.
77. How is the 7-day exam notice measured: up to 00:00 UTC of the exam day, or to some other moment?
78. Nobody has said how far ahead a student may book a lesson, so a student can book a lesson two years ahead.
79. After a student has passed, may the back office still add credits for that student with a purchase?
80. Nobody has said an opening must end after it starts, so an opening that ends before it starts is accepted and gives no free hours.
81. Should the monthly report list instructors who had no lessons that month, with zero pay?
82. Nobody has said openings cannot fall on public holidays, so openings and lessons can be made on 25 December.
83. Can an exam be booked for a Sunday, when the school is closed?
84. Nobody has said how far ahead a student may book an exam, so a student can book an exam years ahead.
85. On which date is the 17-year rule checked, and is a lesson or an exam on the student's 17th birthday allowed? Does the rule apply to exams as well as lessons?
86. Nobody has said how far ahead an opening can be made, so an instructor can open hours three years ahead.
87. If the day of a booked exam passes and no result is entered, should the exam stay `booked` forever and block the student's next exam, or is there a deadline or an automatic result?
88. Nobody has said an opening that ends before it starts is refused, so it is saved and gives no free hours.
89. After a failed exam, can the student book again straight away? Is there a waiting time, and is there a limit on attempts?
90. Nobody has said whether an exam may fall on a Sunday, so an exam booked on a Sunday is accepted.
91. Can an exam be booked for a Sunday, when the school is closed? Can a student have a lesson on the same day as their exam?
92. Nobody has said how far ahead a lesson can be booked, so a student can book a lesson two years ahead.
93. After a failed exam, can the student book the next exam straight away, or must they wait or complete more lessons first?
94. Nobody has said which clock the 20:00 pay bonus uses, so a done lesson at 20:00 on the school's clock gets no bonus unless that clock is UTC.
95. After a student has passed, can the back office still add credits with a purchase, or does "nobody can book anything more" also stop purchases?
96. Nobody has said a minimum age for exams, so an exam can be booked for a student under 17.
97. For the 10 `done` lessons needed to book an exam, do lessons with any instructor count, and do lessons typed in by the back office for past days count?
98. Nobody has said whether cancelled lessons count toward a student's 2 lessons in one day, so a cancelled lesson still uses one of the two places.
99. For the 7-day exam rule, is it counted in calendar days, so that booking on the day exactly 7 days before is allowed, or in 168 hours before the start of the exam's day?
100. Nobody has said how a fraction of a cent is rounded, so a done lesson at 20:00 at 1801 an hour pays 2251 cents and the fraction is dropped.
101. Should the 3-missed limit also stop the student from booking exams and buying credits, or only lessons?
102. Nobody has said whether a student blocked after 3 missed lessons may still book exams, so that student can book exams.
103. Does the 3-missed block ever end, for example after a reset or a manual lift by the back office? Do missed lessons typed in by the back office count toward the 3?
104. Nobody has said whether cancelled lessons count toward an instructor's 6 lessons in one day, so a cancelled lesson still uses one of the six places.
105. Can an exam fall on any day, including a Sunday, and is there a limit on how many exams can be booked for one day?
106. Nobody has said a cancelled lesson cannot be marked, so the instructor can mark a cancelled lesson done and it is paid.
107. Must a lesson start exactly on the hour? If a student asks for 18:30, should we refuse the request?
108. Nobody has said whether a student may cancel lessons without limit, so the number of cancellations is unlimited.
109. Can a student's gearbox be changed? If it is, what happens to their future booked lessons that no longer match?
110. Nobody has said a minimum age for booking an exam, so a 12-year-old can book one.
111. Does the 17-year age limit also apply to exams, not only to lessons?
112. Nobody has said a deadline for marking a lesson, so a lesson nobody marks stays booked forever, its credit stays spent and it is never paid.
113. Can an opening start or end at a time that is not on the hour, such as 07:30 or 21:30?
114. Nobody has said whether an instructor may see only their own students, so any instructor with a key can read any student's record, including exams.
115. Can an instructor's gearbox or hourly rate change after lessons are booked? Which rate pays a lesson that was booked before the change?
116. Nobody has said exams may not fall on a Sunday, so an exam booked for a Sunday is accepted.
117. Should the service refuse to create a student who would be under 17 on the day of creation, and refuse a `birth_date` in the future?
118. Nobody has said whether a missed lesson's credit comes back, so it stays spent.
119. When an instructor types in a past opening, can it cover hours that already have lessons in them, or must it be refused?
120. Nobody has said what happens to a booked exam with no result, so it stays booked for good and blocks any other exam for that student.
121. Can an instructor delete or shorten an opening that already has booked lessons in it? If so, what happens to those lessons and their credits?
122. Nobody has said how long a booked exam may wait for its result, so a booked exam with no result stays `booked` forever and blocks the student from booking another.
123. When a student reaches 3 missed lessons, can they still book exams, and do their lessons that are already booked still go ahead?
124. Nobody has said a limit on lessons per week, so one student can book 2 lessons on each of seven days.
125. Can an instructor change or delete an opening after it is entered? If so, what happens to lessons already booked inside it?
126. Nobody has said whether a failed exam returns its 2 credits, so they are not returned.
127. How is a lost API key replaced? How is a student or instructor who leaves the school deactivated, and what happens to their future lessons and exams?
128. Nobody has said a student must wait after failing before booking again, so a student who fails can book a new exam the next day.
129. Should the free-hours list leave out hours the student cannot book (inside the 2-hour notice, or over a daily limit), or does it list every free hour of the instructor?
130. Nobody has said anyone is told when a lesson is booked or cancelled, so the instructor learns of it only by looking at the list.
131. When the back office books a past lesson, does the hour still have to fall inside an opening?
132. Nobody has said whether a student may book another exam right after failing, so the student can book again at once with 10 done lessons and 2 credits.
133. Who may see a student's record: may an instructor look up any student, or only students they have lessons with? Should an instructor see the student's birth date?
134. Nobody has said whether the 2 credits of a failed exam come back, so they are not returned.
135. Can an instructor look up any student with `GET /students/{id}`, or only students they have lessons with? And can a student's exams be seen by an instructor at all?
136. Nobody has said an instructor's cancellation has any limit or penalty, so an instructor can cancel every lesson of a day and the students get their credits back.
137. Should the free-hours list show only the hours this student could actually book, with the same gearbox and age rules applied, or all hours of the instructor?
138. Nobody has said what happens to credits a student still holds after passing, so they stay on the account and cannot be used or paid back.
139. Should the back office be able to list all lessons, not only a student's or an instructor's own lessons?
140. Nobody has said whether a failed exam changes the student's booked lessons, so the lessons stay booked.
141. Can an instructor delete or shorten an opening, and if so, what happens to the lessons that are inside the removed time?
142. Nobody has said a student may not have a lesson on the day of their own exam, so a student can have a lesson and an exam on the same day.
143. Can an instructor read any student's record through `GET /students/{id}`, or only the students they have taught?
144. Nobody has said what happens to a lesson that started before the student passed, so it stays booked and the instructor can still mark it.
145. Should the monthly report list every instructor, including those with no lessons that month, or only instructors with at least one lesson?
146. Nobody has said how long after a lesson an instructor may mark it, so a lesson can be marked a year later.
147. If a past opening typed in by the back office would overlap, or would leave out, an existing lesson, should it be refused or accepted?
148. Nobody has said exams have a minimum age, so a student born in 2020 can book an exam for 2031.
149. If an instructor's `hourly_minor` changes, should past months keep the rate that applied to each lesson, or use the current rate?
150. Nobody has said whether a cancelled lesson can be marked, so an instructor can mark a cancelled lesson as done after its time has ended and the instructor is paid for it.
151. If two instructors have the same name and the same pay, what decides their order in the report?
152. Nobody has said whether a cancelled lesson can be marked, so an instructor can mark a cancelled lesson `done`, which pays them.
153. Can a student's or an instructor's gearbox be changed after creation, and if so, what happens to the bookings that no longer match?
154. Nobody has said an exam cannot fall on a Sunday, so an exam on a Sunday is accepted.
155. Can a student's gearbox change after they are created? Can an instructor's gearbox or hourly rate change?
156. Nobody has said whether an instructor can cancel a booked lesson after it has ended, so the instructor can cancel instead of marking and the student gets the credit back.
157. "From 10 lessons in one purchase, those lessons cost 10% less": does the 10% apply to all lessons in that purchase, or only to the lessons from the 10th onward?
158. Nobody has said whether a lesson that ended and was never marked pays anything, so it pays nothing and nobody is told.
159. Can a student's name or `birth_date`, or an instructor's name or `hourly_minor`, be corrected after creation, and does a correction change reports already issued?
160. Nobody has said exams differ by gearbox, so an automatic student books the same exam as a manual student.
161. Should the monthly report list instructors who have no lessons in that month, with zero pay?
162. Nobody has said how long a note may be, so a note of any length is stored.
163. Is there a limit to how many credits a student can hold at one time?
164. Nobody has said a length for the note, so a note of any length is stored and returned in full.
165. If an instructor leaves the school, what happens to their future lessons, their openings and their pay for the month?
166. Nobody has said a student who failed must wait before the next exam, so they can book another exam at once for any day at least 7 days away.
167. If two instructors have the same name and the same pay, what order should the report use?
168. Nobody has said how late a lesson may be marked, so a lesson can be marked months after it ended.
169. Should the free-hours list show only the hours that this student can actually book (matching gearbox, age, notice, daily limits), or every free hour of the instructor?
170. Nobody has said whether an empty note is kept, so `""` is stored and returned as `""`, not `null`.
171. Does the 3-missed block count missed lessons across all instructors, and do missed lessons typed in by the back office count too?
172. Nobody has said a deadline for entering an exam result, so an exam whose result is never entered stays booked forever and blocks any new exam booking.
173. Can the back office add an opening on behalf of an instructor, or only the instructor?
174. Nobody has said what happens to a booked lesson whose time has ended and that nobody marked, so it stays booked and pays nothing in the report.
175. May a `missed` lesson carry a note, as a `done` lesson may?
176. Nobody has said how many lessons an instructor may cancel, so an instructor can cancel without limit, and the student keeps the credit.
177. Do the lessons typed in by the back office count toward the 10 `done` lessons needed to book an exam?
178. Nobody has said the 10 done lessons must be recent, so lessons done years ago count.
179. Can the back office cancel a lesson that has already been marked `done` or `missed`?
180. Nobody has said how to round the 25% premium, so a done lesson at 20:00 for an instructor at 1801 cents an hour pays 2251 cents.
181. After a student has passed, can the back office still sell them credits at the desk, or should purchases be refused as well?
182. Nobody has said whether a student may cancel a lesson after it has started, so a student can cancel a booked lesson after its start and the credit is lost.
183. Nobody has said the lock after 3 missed lessons stops exams too, so a student locked out of lessons can still book exams.
184. Nobody has said how to round half-pay for a missed lesson, so a missed lesson at 10:00 for an instructor at 1801 cents an hour pays 900 cents.
185. Nobody has said which students an instructor may see, so an instructor's key returns the full record, with credits and exams, of any student whose id they know.
186. Nobody has said the free list hides hours where the asking student already has a lesson, so the list shows hours that student cannot take.
187. Nobody has said which instructors appear in the report when they had no lessons in the month, so they are left out of it.
188. Nobody has said what `GET /lessons` returns when `from` or `to` is missing, so it returns all of the caller's lessons.
189. Nobody has said which instructors appear in a report, so an instructor with no lessons in that month is left out of the list.
190. Nobody has said in which order the lessons in GET /lessons come, so they come in whatever order the database returns.
191. Nobody has said the order of lessons in the list, so they come in the order they were booked.
192. Nobody has said a report is final once run, so a lesson marked in June changes the May report when it is run again.
193. Nobody has said what happens to a student's already booked lessons when they reach 3 missed, so those lessons stay booked and can still be marked.
194. Nobody has said an instructor with no lessons in the month should be left out of the report, so they appear with `done` 0, `missed` 0 and `pay_minor` 0.
195. Nobody has said a student may not cancel a lesson after it has started, so a student can cancel a lesson that is already over and lose the credit.
196. Nobody has said whether a lesson marked missed because the instructor could not come counts against the student, so it counts and the credit stays spent.
197. Nobody has said whether `lessons` must be a whole number, so a purchase of 2.5 lessons is accepted at 10000 cents.
198. Nobody has said a limit on the length of a note, so an instructor can write a note of any length.
199. Nobody has said what happens when one student sends two booking calls at the same moment with one credit, so both may succeed and the credits go to -1.
200. Nobody has said whether a missed lesson's credit comes back, so it is not returned.
201. Nobody has said whether the back office may list lessons, so its calls to `GET /lessons` are refused.
202. Nobody has said a length for a student's name, so a name of any length is stored and returned in full.
