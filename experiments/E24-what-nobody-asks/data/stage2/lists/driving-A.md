1. How is a lost API key replaced? How is a student or instructor who leaves the school deactivated, and what happens to their future lessons and exams?
2. If an instructor never marks a booked lesson after it ends, does it stay `booked` forever, become `missed` automatically, or pay nothing? Is there a deadline for marking?
3. Which booking rules can the back office override? For example: the 17-year age rule, the gearbox match, the 2-lessons-a-day limit, the 6-lessons-a-day limit, the 10 done lessons needed for an exam, the 7-day exam notice, and the credit balance.
4. Nobody has said an instructor may read only the students they teach, so any instructor can read the birth date and exam results of any student.
5. Nobody has said whether an opening can be removed or changed, so a wrong opening stays and its free hours stay bookable.
6. If an instructor's `hourly_minor` changes, does a lesson pay the rate in force when it took place, or the current rate when the report is run?
7. Should the free-hours list leave out hours the student cannot book (inside the 2-hour notice, or over a daily limit), or does it list every free hour of the instructor?
8. Which lesson statuses count toward the 2-lessons-per-day limit for a student and the 6-lessons-per-day limit for an instructor: only `booked`, `done` and `missed`, or also `cancelled`?
9. If the day of a booked exam passes and no result is entered, should the exam stay `booked` forever and block the student's next exam, or is there a deadline or an automatic result?
10. If an instructor leaves the school, what happens to their future lessons, their openings and their pay for the month?
11. The 20:00 pay bonus, the Sunday closing, the "day" limits (2 lessons per student, 6 per instructor) and the 17-year rule all work on UTC times in the brief. Do you mean the school's local clock instead, and if so which time zone, including daylight saving?
12. Nobody has said an instructor's rate can be corrected, and no endpoint changes it, so a mistyped rate stays and every later report pays with it.
13. When an instructor cancels a lesson, its hour is not free again. Should that hour stay unbookable for good, be offered again for a different lesson, or stay closed until the instructor opens it again? Should the student get anything beyond the returned credit?
14. Can a student's gearbox be changed? If it is, what happens to their future booked lessons that no longer match?
15. If a student cancels a lesson after it has already started, does the student lose the credit, and is that cancellation allowed at all?
16. When a lesson is marked `missed`, is its credit refunded, or is the credit lost?
17. After a failed exam, can the student book again straight away? Is there a waiting time, and is there a limit on attempts?
18. When an instructor or the back office cancels a lesson, is the credit always given back, even if the cancellation is less than 24 hours before the start?
19. Nobody has said what happens to a booked lesson when an instructor adds an opening over it, so the lesson stays booked.
20. Should the monthly report list instructors who had no lessons that month, with zero pay?
21. Does the 3-missed block ever end, for example after a reset or a manual lift by the back office? Do missed lessons typed in by the back office count toward the 3?
22. When pay has a fraction of a cent (for example an odd hourly rate with the 25% bonus or the half pay for a missed lesson), how is it rounded, and is the rounding done per lesson or on the monthly total?
23. When a student fails an exam, are the 2 credits given back or kept?
24. Nobody has said whether a student who has passed may buy credits, so a purchase for a passed student is accepted.
25. When a student reaches 3 missed lessons, can they still book exams, and do their lessons that are already booked still go ahead?
26. Can an instructor delete or shorten an opening that already has booked lessons in it? If so, what happens to those lessons and their credits?
27. When the back office types in a past lesson, must its hour fall inside an opening that existed at that time, or can it be entered with no opening at all?
28. Can the back office mark a lesson on the instructor's behalf, for example when the instructor forgets?
29. Should the back office be able to list all lessons, not only a student's or an instructor's own lessons?
30. Does the rule "nobody takes a lesson before they turn 17" also apply to exams?
31. Nobody has said openings cannot fall on public holidays, so openings and lessons can be made on 25 December.
32. Can an exam be booked for a Sunday, when the school is closed?
33. Should the 3-missed limit also stop the student from booking exams and buying credits, or only lessons?
34. Nobody has said exams differ by gearbox, so an automatic student books the same exam as a manual student.
35. Nobody has said two students cannot have the same name and birth date, so creating the same person twice makes two records, each with its own credits and key.
36. Nobody has said that a purchase can be undone, so a wrong purchase stays on the student's account.
37. When a student passes, which lessons count as "not started yet": only `booked` lessons with a start in the future, or also `booked` lessons whose start has passed but which have not been marked?
38. When a student passes, should the credits for their unstarted lessons come back in full, even when a lesson is less than 24 hours away?
39. For the 10 `done` lessons needed to book an exam, do lessons with any instructor count, and do lessons typed in by the back office for past days count?
40. Can the back office add an opening on behalf of an instructor, or only the instructor?
41. Can the back office cancel a lesson that has already been marked `done` or `missed`?
42. Does the 3-missed block count missed lessons across all instructors, and do missed lessons typed in by the back office count too?
43. Nobody has said a report is final once run, so a lesson marked in June changes the May report when it is run again.
44. Nobody has said what happens to credits a student still holds after passing, so they stay on the account and cannot be used or paid back.
45. Nobody has said what happens to a lesson that started before the student passed, so it stays booked and the instructor can still mark it.
46. Nobody has said whether a failed exam changes the student's booked lessons, so the lessons stay booked.
47. Nobody has said a student's birth date must be in the past, so a student born in 2040 is created and cannot take a lesson until 2057.
48. Nobody has said a repeated purchase request is recognised, so a retry adds the lessons and the price twice.
49. Nobody has said an instructor's cancellation has any limit or penalty, so an instructor can cancel every lesson of a day and the students get their credits back.
50. Nobody has said whether an instructor can cancel a booked lesson after it has ended, so the instructor can cancel instead of marking and the student gets the credit back.
51. Nobody has said a student may not have a lesson on the day of their own exam, so a student can have a lesson and an exam on the same day.
52. Nobody has said how long a note may be, so a note of any length is stored.
53. Nobody has said the 10 done lessons must be recent, so lessons done years ago count.
54. Nobody has said anyone is told when a lesson is booked or cancelled, so the instructor learns of it only by looking at the list.
55. Nobody has said a limit on lessons per week, so one student can book 2 lessons on each of seven days.
56. Nobody has said how far ahead openings may be made, so an instructor can open hours in 2099.
57. Nobody has said how far ahead a student may book a lesson, so a student can book a lesson two years ahead.
58. Nobody has said how far ahead a student may book an exam, so a student can book an exam years ahead.
59. Nobody has said how many credits a student may hold, so a student can buy 40 lessons again and again and hold any number of credits.
60. Nobody has said whether a student may cancel lessons without limit, so the number of cancellations is unlimited.
