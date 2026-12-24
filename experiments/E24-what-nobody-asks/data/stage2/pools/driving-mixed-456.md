1. Are the school's rules meant in UTC or in local time? This covers the 07:00–22:00 opening window, the Sunday closing, the 20:00 pay premium, the 17th birthday rule, the 24-hour and 2-hour notice rules, and the day used for the daily limits.
2. Nobody has said which days besides Sunday are closed, so an opening can be entered for 25 December and a lesson booked on it.
3. When the back office books a lesson for a student, which rules still apply: enough credits, same gearbox, the 17-year minimum, the limits of 2 lessons a day for the student and 6 a day for the instructor, one lesson at a time, and the block after 3 missed lessons?
4. Nobody has said a student must be unique, so the same student can be created twice, with two keys, two credit balances and two lists of exams.
5. Which rules does the back office bypass when it books a lesson or exam for a student? The brief exempts only the 2-hour and 3-missed rules, and the 7-day rule for exams. Do the credit check, the age rule, the gearbox match, the 2-per-day and 6-per-day limits, the free-hour requirement, the 10-done-lessons rule and the rule against booking for a passed student still apply?
6. Nobody has said that `hourly_minor` must be above zero, so `POST /instructors` with `"hourly_minor": -500` creates an instructor whose lessons pay negative amounts.
7. If a booked lesson's end time passes and the instructor never marks it, should it become `missed` automatically, stay `booked`, or be marked by the back office?
8. Nobody has said how far ahead an opening can be entered, so an instructor can add an opening for the year 2090.
9. When instructor pay leaves a fraction of a cent (for example 1801 × 1.25, or 1801 ÷ 2 for a missed lesson), should it round up, round down or round to the nearest cent, and is that rounded per lesson or on the monthly total?
10. Nobody has said a birth date must be in the past, so a student born next year can be created and cannot take a lesson for seventeen years.
11. When the back office types in a past lesson, must its hour still fall inside an opening of that instructor, and must that hour be free?
12. Nobody has said that `birth_date` must be a real past date, so `POST /students` with `"birth_date": "2090-01-01"` creates a student who can never take a lesson.
13. When a pay amount has a fraction of a cent (for example the 25% premium on an odd hourly rate, or half of an odd rate), how should it be rounded: up, down, or to the nearest cent?
14. Nobody has said a minimum length for an opening, so an opening from 10:00 to 10:15 is accepted and offers no free hour.
15. If an instructor's hourly rate changes, do lessons already given keep the rate in force when they were given, or does the monthly report use the current rate?
16. Nobody has said a name cannot be empty, so an instructor can be created with an empty name.
17. Once a booked lesson's start time has passed, can the student or the back office still cancel it? If nobody marks it, what status does it keep, and does it count for anything, such as pay or missed lessons?
18. Nobody has said how an instructor or student leaves, and no endpoint removes or deactivates one, so a student who stopped coming keeps their `api_key` and can keep booking.
19. Once a month is over, should its instructor report stay fixed, or should late marks, late cancellations and back-dated bookings change that month's pay?
20. Nobody has said an opening may not cover a lesson already booked, so an opening entered over a booked lesson is accepted and the lesson stays booked.
21. When an instructor cancels a lesson, the hour is not free again. What should happen to that hour, and should the student be offered another hour or instructor?
22. Nobody has said an hourly rate must be above zero, so an instructor created with `hourly_minor` -1800 is paid negative amounts in the report.
23. When a lesson is marked `missed`, does the student's credit stay spent? Does the `missed` mark mean the student did not come, or that the instructor did not? Who decides, and does a missed lesson ever refund anything?
24. Nobody has said what happens to a lost `api_key`, and no call shows or replaces it, so that student or instructor cannot get back in.
25. When an instructor cancels a lesson, the hour is not free again. Should it stay blocked for good, or can the instructor free it later by adding an opening over it?
26. Nobody has said an instructor may remove an opening, so a mistaken opening cannot be removed and keeps offering its free hours until they start.
27. When the back office cancels a lesson less than 24 hours before its start, does the student keep the credit?
28. Nobody has said how an hourly rate is changed, so it stays as first entered for every lesson the instructor ever gives.
29. Can the back office mark a lesson `done` or `missed` on the instructor's behalf when the instructor forgets?
30. Nobody has said that an instructor may see only their own students, so `GET /students/{id}` shows the birth date, credits and exams of any student to any instructor.
31. If the back office cancels a lesson on the instructor's behalf, should that count as the instructor cancelling (the hour stays blocked), or as a cancellation that frees the hour?
32. Nobody has said free hours must be bookable by a student, so an hour that starts in 90 minutes is listed as free.
33. When a lesson is marked missed, does the student's credit stay spent, or does it come back?
34. Nobody has said an instructor or a student can be removed, so one who has left the school keeps a working key and their openings or lessons.
35. Can an instructor mark a lesson that was cancelled earlier? The brief only says a lesson can be marked once it has ended.
36. Nobody has said that an opening must end after it starts, so `POST /openings` with `10:00` to `09:00` is stored as an opening.
37. Can a booked lesson be cancelled after its start time has passed, and if so, does the 24-hour credit rule apply to it?
38. Nobody has said the free-hours list depends on who asks, so a student whose gearbox differs from the instructor's sees that instructor's free hours.
39. Do cancelled lessons count toward the student's limit of 2 a day, the instructor's limit of 6 a day, and the rule of one lesson at a time?
40. Nobody has said a key expires or can be replaced, so a key given out works for as long as the service runs.
41. Which lesson statuses count toward the student's limit of 2 lessons per day and the instructor's limit of 6 per day: `booked`, `done`, `missed`, `cancelled`?
42. Nobody has said that an opening cannot be removed or changed, and no endpoint does either, so a mistyped opening stays in the schedule forever.
43. When a student's lesson is marked `missed`, should the student keep the credit with no refund?
44. Nobody has said a student must have one instructor, so a student may book each lesson with a different instructor of their gearbox.
45. When a student reaches 3 missed lessons, do their lessons already booked for the future still stand, or are they cancelled?
46. Nobody has said an instructor may read only their own students, so any instructor can read any student's birth date, credits and exams.
47. The 25% bonus and the half-price missed lessons can produce half cents. Is the rounding done per lesson or on the monthly total, and which way does a half cent go?
48. Nobody has said how far ahead an opening may be added, so an instructor can open hours in 2040.
49. Apart from the 2-hour notice rule and the 3-missed-lessons block, which rules bind the back office when it books a lesson: credits, age, gearbox, daily limits, no overlap, and the free-hour rule?
50. Nobody has said how many lessons an instructor may cancel, so there is no limit on how many lessons an instructor can cancel.
51. Is there a deadline for an instructor to mark a lesson after it ends? If a booked lesson is never marked, should it pay nothing and count as neither done nor missed?
52. Nobody has said a purchase cannot be repeated, so a purchase request sent twice gives the student double the lessons.
53. In the monthly report, are instructors who had no lessons in that month listed with zero, or left out?
54. Nobody has said that the free list leaves out hours less than 2 hours away, so `GET /instructors/{id}/free` shows an hour that starts in 30 minutes, which the booking then refuses.
55. Which lessons count toward the student's limit of 2 a day, the instructor's limit of 6 a day, and the rule of no two lessons at once: only `booked` ones, or also `done` and `missed` ones? Are cancelled lessons never counted?
56. Nobody has said whether a cancelled lesson counts toward a student's 2 lessons in one day, so it does not count.
57. Can a booked lesson whose start time has passed, but which is not yet marked, still be cancelled, and by whom?
58. Nobody has said a purchase must be paid before its credits are added, so the credits are added as soon as the request arrives, paid or not.
59. If two instructors have the same `pay_minor` and the same `name`, what order should they appear in?
60. Nobody has said how far ahead a lesson may be booked, so a student can book a lesson for 2040.
61. Does the instructor's limit of 6 lessons a day also apply to the back office's bookings?
62. Nobody has said a cancelled lesson cannot be marked, so an instructor can mark a cancelled lesson done and it is then counted as done.
63. Should an instructor ever be able to mark a lesson that was cancelled?
64. Nobody has said a passed student cannot buy credits, so they can buy credits that can never be used.
65. When an instructor cancels a lesson, its hour is not free again. Does that hour stay closed for good, and who can reopen it? Does the instructor's cancellation count against them in any way?
66. Nobody has said how many lessons a student may book in a week, so a student can book 14 lessons in one week.
67. Once a student has 3 missed lessons, should that student still be able to book exams, or should exams be blocked too?
68. Nobody has said how long after its end a lesson can be marked, so a lesson can be marked a year later.
69. Does the back office skip the requirement of 10 done lessons before an exam can be booked?
70. Nobody has said how half a cent is rounded, so the service cuts it off, and a single 20:00 lesson at 1830 an hour pays 2287.
71. Can an instructor delete or shorten an opening that already has booked lessons in it? If so, what happens to those lessons and their credits?
72. Nobody has said whether a lesson can be booked on the day of a student's exam, so a student with an exam on 2031-06-10 can book a lesson at 18:00 that day.
73. Once a student has 3 missed lessons, should their future lessons that are already booked stay booked?
74. Nobody has said a lesson must be marked, so a lesson that ended and was never marked stays booked and pays the instructor nothing.
75. Does the 17-year minimum also apply to booking exams, not only lessons?
76. Nobody has said an opening must end after it starts, so an opening from 18:00 to 18:00 is stored and gives no free hour.
77. For the exam rule "at least 7 days before its day", is the test made in whole UTC calendar days, so that booking on the day 7 days earlier is allowed, or as 168 hours before the start of the exam day?
78. Nobody has said what happens to a booked lesson whose end has passed and that nobody marked, so it stays `booked` forever, is not paid, and does not count toward the 3 `missed` lessons.
79. After a student passes, may the back office still sell them credits (purchases), or are purchases stopped too?
80. Nobody has said which month a late mark counts in, so a lesson that started in May and was marked in June appears in the May report only when that report is produced after the mark.
81. Can exams be booked on a Sunday, when the school is closed?
82. Nobody has said an opening cannot be removed or changed, so a typed-in opening stays in the instructor's free hours even when they cannot teach.
83. Do the 10 `done` lessons needed for an exam include lessons the back office typed in, and lessons with instructors of either gearbox?
84. Nobody has said that an instructor may mark only a lesson that is not cancelled, so the instructor is paid for a `done` lesson the student had cancelled.
85. If a student passes while one of their lessons has already started but is not yet marked, should that lesson be left alone, to be marked and paid as usual?
86. Nobody has said how to round a premium that is not a whole cent, so a done lesson at 20:00 for an instructor paid 1831 an hour pays 2288 cents, rounded down.
87. For the 7-day exam rule, what is the last moment to book an exam for 10 May: the start of 3 May, or any time on 3 May?
88. Nobody has said a free hour must be far enough ahead to book, so the free list shows an hour starting in 90 minutes, which a student is then refused.
89. After a student fails an exam, can they book another one straight away? Do they need 10 new `done` lessons, or do the old ones still count?
90. Nobody has said a deadline for marking a lesson, so an instructor can mark a lesson from last spring `done` now, and the report for that month changes.
91. Can a cancelled lesson be marked by its instructor?
92. Nobody has said how to round half of an odd amount, so a missed lesson for an instructor paid 1831 an hour pays 915 cents, rounded down.
93. After a failed exam, must the student wait before booking a retake, or is there a limit on how many attempts they can make?
94. Nobody has said two bookings of one student at the same moment cannot both spend the last credit, so both can succeed and leave the student at -1 credits.
95. After a student passes, can the back office still add credits to them with a purchase?
96. Nobody has said a limit on the length of `note`, so a note of 10,000 characters is stored as written.
97. Does the 17-year minimum age also apply to exams?
98. Nobody has said an instructor with no lessons in the month is left out of the report, so every instructor appears, with 0 done, 0 missed and 0 pay.
99. After a student has passed, can the school still sell them more lessons, even though no more bookings are allowed?
100. Nobody has said whether cancelled lessons count toward a student's 2 lessons a day, so a student who has two cancelled lessons in one day cannot book any lesson that day.
101. May an exam be booked on a Sunday, given that the driving school is closed on Sundays?
102. Nobody has said whether a `missed` lesson gives its credit back, so the credit stays spent even when the instructor did not come.
103. May an exam be held on a Sunday or on another day the school is closed?
104. Nobody has said a missed lesson gives its credit back, so the student's credit stays spent.
105. Should a student see every free hour of an instructor, including hours they cannot book (wrong gearbox, under 17, or instructor already full that day), or only the hours they can book?
106. Nobody has said whether cancelled lessons count toward an instructor's 6 lessons a day, so each cancelled lesson uses up one of those 6 places that day.
107. Does the rule about not taking a lesson before turning 17 also apply to exams? Can an exam day fall before the student's 17th birthday?
108. Nobody has said whether a lesson that has already started can be cancelled, so an instructor can cancel a lesson that began an hour ago and the student's credit comes back.
109. Apart from Sundays, on which days is the school closed (public holidays, Christmas, a summer break, and so on)?
110. Nobody has said a limit on the length of a note, so a note of 10,000 characters is stored as written.
111. Can an instructor look up any student by id, or only students they have taught? May they see that student's exams and lessons with other instructors?
112. Nobody has said a booked lesson cannot be cancelled after its start, so a student can cancel it after it has started and lose the credit.
113. When a student has 3 `missed` lessons and can only be booked by the back office, does that also stop the student booking exams?
114. Nobody has said what order `GET /lessons` returns, so the lessons come out in the order they were created, not by start time.
115. For the 7-day notice on exams, is the cut-off midnight at the start of the exam day, and is booking exactly 7 days before allowed?
116. Nobody has said a limit on how many credits a student may hold, so a student who buys 40 lessons 50 times holds 2000 credits.
117. Can an instructor delete or shorten an opening that already has lessons booked inside it? If so, what happens to those lessons?
118. Nobody has said a mark needs a `booked` lesson, so a `cancelled` lesson can be marked `done` after its time and the instructor is paid for it.
119. Which students can an instructor see through `GET /students/{id}`: any student, or only students they have lessons with? Should the instructor see the student's exams?
120. Nobody has said what happens when `from` or `to` is missing, so `GET /lessons` with no dates returns all of the caller's lessons.
121. After a failed exam, may the student book a new one straight away, or is there a waiting time?
122. Nobody has said a passed student may not buy credits, so a student who has passed can still buy lessons.
123. Must openings start and end on the hour, or can an instructor open 09:30 to 11:15?
124. Nobody has said how long after a lesson it may be marked, so an instructor can mark a lesson months later and it is paid in the report for its start month.
125. In the free-hours list for a student, should the list show only hours that student may book (same gearbox, old enough, not blocked, enough credits), or every free hour of the instructor?
126. Nobody has said how many credits a student may hold, so a student can buy 40 lessons ten times and hold 400.
127. When the back office books an exam, which rules still apply: the 10 done lessons, the 2 credits, one booked exam at a time, and the age rule?
128. Nobody has said a minimum age for a student, so a student born on 2026-06-01 is created with no check.
129. Can an instructor type in a past opening that overlaps lessons already booked in that time?
130. Nobody has said a lesson that has ended but was never marked is paid, so it is not paid in the report.
131. Can a student's `gearbox` change after they are created, for example after they pass a manual exam and want an automatic one? Can an instructor's `gearbox` change?
132. Nobody has said that a repeated purchase is refused, so the same `{"lessons": 5}` sent twice creates two purchases and charges twice.
133. Should the free-hours list hide hours that a student could not book yet because they fall inside the 2-hour notice window, or should it still list them?
134. Nobody has said a birth date cannot be in the future, so a student born on 2030-01-01 is created.
135. Should the monthly pay report list instructors who gave no lessons that month, with zero pay?
136. Nobody has said a report is fixed once it is run, so a lesson marked later changes the numbers the next time the report is run.
137. If a student cancels less than 24 hours before a lesson because of an emergency, should the back office be able to give the credit back?
138. Nobody has said that a student who has passed may still be sold credits, so `POST /students/{id}/purchases` for them adds credits and takes money.
139. Can an instructor add an opening over a time that already has a lesson booked in it, and if so, what happens to that lesson?
140. Nobody has said the 17-year rule covers exams, so a student who is 16 can book and take an exam.
141. If a student or instructor loses their access key, how is it reissued, and should the old key stop working at once?
142. Nobody has said an instructor with no lessons in the month is listed, so they are left out of the report.
143. When a student passes, what happens to a lesson that has already started but has not been marked? Does it stay as it is, or is it cancelled like the lessons that have not started yet?
144. Nobody has said that a student with 3 `missed` lessons may still book exams, so that student can book an exam themselves.
145. Should an instructor be able to remove or correct an opening they entered by mistake?
146. Nobody has said which students an instructor may read, so any instructor can read any student's birth date, credits and exams.
147. If an instructor leaves the school, what happens to their future lessons, their openings, and the pay for months already passed?
148. Nobody has said a note has a length limit, so a note of any length is stored.
149. When a student passes, are the cancelled lessons' hours free again for other students?
150. Nobody has said that an exam day must be after the student turns 17, so a 15-year-old student can book an exam for a day when they are 15.
151. Should an instructor with no lessons in the month still appear in the report, with zero pay?
152. Nobody has said what happens to an instructor's key when they leave, so their key keeps working.
153. Are there any exceptions to the 24-hour cancellation rule, such as illness, or does the rule always apply?
154. Nobody has said a note cannot come with `missed`, so a note sent with a `missed` mark is stored.
155. Is there a limit on how far back the back office can type in past openings, lessons or exams?
156. Nobody has said that an exam may not fall on a Sunday, so an exam on Sunday 2031-06-08 is booked.
157. For two instructors with the same pay and the same name, which should come first?
158. Nobody has said a waiting time after a failed exam, so a student who failed can book a new exam for 7 days ahead, paying 2 more credits at once.
159. Can a student have a lesson on the same day as a booked exam?
160. Nobody has said what happens to a student's booked lessons after their third `missed`, so they stay booked and take place.
161. May a student book a lesson on the day of their own booked exam?
162. Nobody has said how long after a failed exam a student may book again, so a student who failed in the morning can book another exam that afternoon.
163. Should an instructor be able to see any student, or only students who have a lesson with them? Which fields should an instructor see of a student, including their exams?
164. Nobody has said a deadline for an exam result, so a result can be given a year after the exam day.
165. When a student is blocked from booking lessons after 3 `missed` lessons, do their already booked lessons stay booked, or are they cancelled?
166. Nobody has said an exam needs the student to be 17, so a student aged 12 can book an exam.
167. Can an instructor change or add a note after marking a lesson, and can a note be written on a `missed` lesson?
168. Nobody has said a deadline for entering an exam result, so an exam booked for 2027 can be marked passed in 2031, which cancels the student's lessons then.
169. Should a failed exam end the student's ability to book lessons, or is the student free to keep taking lessons until they book another exam?
170. Nobody has said a student with three missed lessons is refused exams, so that student can book an exam alone.
171. Is there a maximum number of credits a student may hold at one time?
172. Nobody has said an exam day cannot be a Sunday, so an exam can be booked for a Sunday, when the school is closed.
173. If a student loses their key, who may issue a new one?
174. Nobody has said how ties in the report are ordered beyond `name`, so two instructors with the same name and pay come out in an order that is not fixed.
175. Nobody has said a lesson and an exam may not fall on the same day, so a student can have a lesson at 09:00 and an exam on that day.
176. Nobody has said how many times a student may retake a failed exam, so a student can book the exam again straight away and pay 2 credits each time.
177. Nobody has said whether an instructor with no `done` or `missed` lessons in the month appears in the report, so that instructor is left out.
178. Nobody has said an exam may not fall on a Sunday, so an exam for 2031-05-11 is accepted.
179. Nobody has said a `from` day later than `to` is refused, so the lessons list is empty.
180. Nobody has said how to round cents, so a `missed` lesson at `hourly_minor` 1801 is paid 900 with the half cent dropped, and a `done` lesson at 20:00 is paid 2251.
181. Nobody has said a name must be filled in, so an instructor created with an empty name is accepted.
182. Nobody has said how long a range of days in the lessons list may be, so a request for twenty years returns every lesson in one answer.
183. Nobody has said an hourly rate must be above zero, so an instructor created with 0 an hour is accepted and a done lesson pays 0.
184. Nobody has said how a student's gearbox is changed, so it stays as first created, whatever the student has learned since.
