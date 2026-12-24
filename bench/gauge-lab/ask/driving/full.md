# Lessons and exams for our driving school

We have nine instructors and about two hundred students. Today the instructors keep paper diaries, the students phone the desk to get a lesson, and we count by hand who has paid for what. Build the service that replaces this, in this project, as an HTTP JSON API on the PostgreSQL database it is already connected to. We charge students and pay instructors from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each instructor and each student uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:00:00Z`, days like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

An instructor is always returned as `{"id", "name", "gearbox", "hourly_minor"}`.

A student is always returned as `{"id", "name", "birth_date", "gearbox", "credits", "exams"}`, where `exams` is the list of their exams, earliest `day` first.

A lesson is always returned as `{"id", "student_id", "instructor_id", "status", "start", "end", "note"}`. The `note` is `null` until the instructor writes one.

An exam is always returned as `{"id", "student_id", "status", "day"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /instructors` | admin | Creates an instructor from `{"name", "gearbox": "manual", "hourly_minor": 1800}`. `gearbox` is `manual` or `automatic`. Returns `201` with the instructor and their `api_key` |
| `POST /students` | admin | Creates a student from `{"name", "birth_date": "2012-03-20", "gearbox": "manual"}`, with 0 credits. Returns `201` with the student and their `api_key` |
| `GET /students/{id}` | student, instructor, admin | Returns the student, without the key |
| `POST /students/{id}/purchases` | admin | Adds credits from `{"lessons": 5}`. Returns `201` with `{"id", "student_id", "lessons", "price_minor"}` |
| `POST /openings` | instructor | Adds a time they can teach, from `{"start", "end"}`. Returns `201` with `{"id", "instructor_id", "start", "end"}` |
| `GET /instructors/{id}/free?day=2031-05-10` | anyone with a key | Returns `{"free": ["2031-05-10T18:00:00Z"]}`, the free hours of that day, earliest first |
| `POST /lessons` | student, admin | Books a lesson from `{"instructor_id", "start"}`. Returns `201` with the lesson, `booked` |
| `GET /lessons?from=2031-05-01&to=2031-05-31` | student, instructor | Returns `{"lessons": [...]}` with their own lessons between those two days, both included |
| `POST /lessons/{id}/cancel` | its student, its instructor, admin | Cancels a `booked` lesson. Returns it, `cancelled` |
| `POST /lessons/{id}/mark` | its instructor | From `{"result": "done", "note": "Practise parking"}` or `{"result": "missed"}`. The note is optional. Returns the lesson, with that status |
| `POST /exams` | student, admin | Books an exam from `{"day"}`. Returns `201` with the exam, `booked` |
| `POST /exams/{id}/result` | admin | From `{"passed": true}`. Returns the exam, `passed` or `failed` |
| `GET /reports/instructors?month=2031-05` | admin | Returns `{"month", "instructors": [{"instructor_id", "name", "done", "missed", "pay_minor"}]}` |

**Openings.** Instructors can also type in past openings. Two openings of the same instructor never overlap, but one can start when the other ends. We close on Sundays, so no opening touches a Sunday. An opening stays between 07:00 and 22:00 of one day. A free hour starts on the hour, falls whole inside one opening and has no lesson in it. The list of free hours leaves out those that have already started.

**Credits.** Students pay at the desk. Each lesson they buy is one credit and costs 4000. A purchase is for 1 to 40 lessons. From 10 lessons in one purchase, those lessons cost 10% less. The first purchase of each student also has 5000 of registration in its price. Credits do not expire and are never turned back into money.

**Booking.** A lesson lasts 60 minutes, takes one free hour of the instructor and spends one credit at once. The back office adds `student_id` to book lessons and exams for a student, and can also type in past ones. A booking is refused when the student does not have enough credits for it. When two students ask for the same hour at the same moment, only one gets it and the other pays nothing. Students book a lesson at least 2 hours before it starts, but the back office can do it later. Nobody books a lesson more than 30 days ahead. A student never has two lessons at once. A student has at most 2 lessons in one day, whoever books them. An instructor gives at most 6 lessons in one day, and the rest of that day stops being free. A student only takes lessons with instructors of their same `gearbox`. Nobody takes a lesson on a day before they turn 17. After 3 `missed` lessons in total, only the back office can book lessons for that student. Our app sends an `Idempotency-Key` header with every booking and every purchase, and a key repeated by the same caller returns what the first call created and does nothing else.

**Cancelling.** Cancelling a lesson gives its credit back. A student who cancels less than 24 hours before the start loses the credit, but not at exactly 24 hours, and not when somebody else cancels. A lesson can be cancelled only until the moment it starts. The hour of a cancelled lesson is free again, unless it was the instructor who cancelled. Cancelled lessons do not count towards any limit. Cancelling a lesson that is already `cancelled` returns it as it is and changes nothing.

**After the lesson.** The instructor marks how each lesson went. A lesson can be marked only once it has ended. A `missed` lesson does not give the credit back. A lesson that is already `done` or `missed` cannot be marked again.

**Who sees what.** Students only see their own data. The list of lessons goes from the earliest `start` to the latest, and those with the same `start` go in the order in which they were booked. The list of lessons includes the cancelled ones. An instructor can only read students who have, or once had, a lesson with them, whatever its status.

**Exams.** We take our students to the exam on Tuesdays and Thursdays only. An exam cannot be moved or cancelled. Its result goes in on its `day` or later, and is final. A student needs 10 `done` lessons when the exam is booked. Students book an exam at least 7 days before its day, but the back office can do it later. A student has only one `booked` exam at a time. An exam costs 2 credits, spent when it is booked. After a `failed` exam, the next one is at least 15 days later. Nobody can book anything more for a student who has passed. When a student passes, their lessons that have not started yet are cancelled and those credits come back.

**Paying instructors.** The report covers the lessons that start in the month. A `done` lesson pays the instructor their `hourly_minor`, and 25% more if it starts at 20:00 or later. A `missed` lesson pays half of what it would pay if it were `done`. The only rounding is at the end, on the pay of the whole month, to the nearest cent, with half a cent up. For example, 10 lessons at 1830 an hour, 2 of them at 20:00, pay 18300 + 915 = 19215. The instructor with the highest `pay_minor` goes first, and those with the same pay go by `name`. Instructors without lessons that month are in the report too, with zeros.
