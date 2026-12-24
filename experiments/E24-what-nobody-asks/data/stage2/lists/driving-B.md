1. Apart from Sundays, on which days is the school closed (public holidays, Christmas, a summer break, and so on)?
2. Which students can an instructor see through `GET /students/{id}`: any student, or only students they have lessons with? Should the instructor see the student's exams?
3. If an instructor leaves the school, what happens to their future lessons, their openings, and the pay for months already passed?
4. Should an instructor be able to remove or correct an opening they entered by mistake?
5. After a failed exam, must the student wait before booking a retake, or is there a limit on how many attempts they can make?
6. If a student or instructor loses their access key, how is it reissued, and should the old key stop working at once?
7. After a student has passed, can the school still sell them more lessons, even though no more bookings are allowed?
8. Nobody has said a student must be unique, so the same student can be created twice, with two keys, two credit balances and two lists of exams.
9. If an instructor's hourly rate changes, do lessons already given keep the rate in force when they were given, or does the monthly report use the current rate?
10. Nobody has said how long after its end a lesson can be marked, so a lesson can be marked a year later.
11. If a booked lesson's end time passes and the instructor never marks it, should it become `missed` automatically, stay `booked`, or be marked by the back office?
12. Are there any exceptions to the 24-hour cancellation rule, such as illness, or does the rule always apply?
13. Can the back office mark a lesson `done` or `missed` on the instructor's behalf when the instructor forgets?
14. When the back office types in a past lesson, must its hour still fall inside an opening of that instructor, and must that hour be free?
15. Once a month is over, should its instructor report stay fixed, or should late marks, late cancellations and back-dated bookings change that month's pay?
16. Nobody has said a purchase cannot be repeated, so a purchase request sent twice gives the student double the lessons.
17. Are the school's rules meant in UTC or in local time? This covers the 07:00–22:00 opening window, the Sunday closing, the 20:00 pay premium, the 17th birthday rule, the 24-hour and 2-hour notice rules, and the day used for the daily limits.
18. When an instructor cancels a lesson, its hour is not free again. Does that hour stay closed for good, and who can reopen it? Does the instructor's cancellation count against them in any way?
19. Should a student see every free hour of an instructor, including hours they cannot book (wrong gearbox, under 17, or instructor already full that day), or only the hours they can book?
20. If the back office cancels a lesson on the instructor's behalf, should that count as the instructor cancelling (the hour stays blocked), or as a cancellation that frees the hour?
21. Nobody has said a deadline for entering an exam result, so an exam booked for 2027 can be marked passed in 2031, which cancels the student's lessons then.
22. Once a student has 3 missed lessons, should that student still be able to book exams, or should exams be blocked too?
23. When a student reaches 3 missed lessons, do their lessons already booked for the future still stand, or are they cancelled?
24. Can a student's `gearbox` change after they are created, for example after they pass a manual exam and want an automatic one? Can an instructor's `gearbox` change?
25. Which rules does the back office bypass when it books a lesson or exam for a student? The brief exempts only the 2-hour and 3-missed rules, and the 7-day rule for exams. Do the credit check, the age rule, the gearbox match, the 2-per-day and 6-per-day limits, the free-hour requirement, the 10-done-lessons rule and the rule against booking for a passed student still apply?
26. When a lesson is marked `missed`, does the student's credit stay spent? Does the `missed` mark mean the student did not come, or that the instructor did not? Who decides, and does a missed lesson ever refund anything?
27. Nobody has said how far ahead an opening can be entered, so an instructor can add an opening for the year 2090.
28. When instructor pay leaves a fraction of a cent (for example 1801 × 1.25, or 1801 ÷ 2 for a missed lesson), should it round up, round down or round to the nearest cent, and is that rounded per lesson or on the monthly total?
29. Nobody has said how far ahead a lesson may be booked, so a student can book a lesson for 2040.
30. In the monthly report, are instructors who had no lessons in that month listed with zero, or left out?
31. Can a student have a lesson on the same day as a booked exam?
32. Do the 10 `done` lessons needed for an exam include lessons the back office typed in, and lessons with instructors of either gearbox?
33. Can exams be booked on a Sunday, when the school is closed?
34. Nobody has said how many lessons an instructor may cancel, so there is no limit on how many lessons an instructor can cancel.
35. Nobody has said a minimum age for a student, so a student born on 2026-06-01 is created with no check.
36. Should the free-hours list hide hours that a student could not book yet because they fall inside the 2-hour notice window, or should it still list them?
37. Can an instructor change or add a note after marking a lesson, and can a note be written on a `missed` lesson?
38. Nobody has said how many lessons a student may book in a week, so a student can book 14 lessons in one week.
39. Is there a limit on how far back the back office can type in past openings, lessons or exams?
40. Does the 17-year minimum age also apply to exams?
41. Can a booked lesson whose start time has passed, but which is not yet marked, still be cancelled, and by whom?
42. Which lesson statuses count toward the student's limit of 2 lessons per day and the instructor's limit of 6 per day: `booked`, `done`, `missed`, `cancelled`?
43. Is there a maximum number of credits a student may hold at one time?
44. For the 7-day notice on exams, is the cut-off midnight at the start of the exam day, and is booking exactly 7 days before allowed?
45. When a student passes, what happens to a lesson that has already started but has not been marked? Does it stay as it is, or is it cancelled like the lessons that have not started yet?
46. Nobody has said what happens when `from` or `to` is missing, so `GET /lessons` with no dates returns all of the caller's lessons.
47. Nobody has said an opening may not cover a lesson already booked, so an opening entered over a booked lesson is accepted and the lesson stays booked.
48. Nobody has said a limit on the length of `note`, so a note of 10,000 characters is stored as written.
49. Nobody has said a purchase must be paid before its credits are added, so the credits are added as soon as the request arrives, paid or not.
50. Should a failed exam end the student's ability to book lessons, or is the student free to keep taking lessons until they book another exam?
51. Nobody has said a student must have one instructor, so a student may book each lesson with a different instructor of their gearbox.
52. Nobody has said how long a range of days in the lessons list may be, so a request for twenty years returns every lesson in one answer.
53. Must openings start and end on the hour, or can an instructor open 09:30 to 11:15?
54. When a student passes, are the cancelled lessons' hours free again for other students?
55. Nobody has said what order `GET /lessons` returns, so the lessons come out in the order they were created, not by start time.
56. Nobody has said that an opening must end after it starts, so `POST /openings` with `10:00` to `09:00` is stored as an opening.
57. Nobody has said a `from` day later than `to` is refused, so the lessons list is empty.
58. Should an instructor ever be able to mark a lesson that was cancelled?
59. Nobody has said that `hourly_minor` must be above zero, so `POST /instructors` with `"hourly_minor": -500` creates an instructor whose lessons pay negative amounts.
60. Nobody has said a name cannot be empty, so an instructor can be created with an empty name.
