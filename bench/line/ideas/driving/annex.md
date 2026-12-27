# Technical annex: the server of the driving school

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Students are charged and instructors are paid from its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`, exactly. Each instructor and each student uses the `api_key` that is returned when they are created. It is the personal code that the order talks about. No other answer has that field or shows a key anywhere. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer, also when they come inside a body. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Times** are written `2031-05-10T18:00:00Z`, days `2031-05-10` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply is `null`; it is never left out. A count or an amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come,** unless it says that one can be left out. One that is missing, `null` or of another type is a `400`.
- **Texts** (names and notes): any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes, backslashes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat, also between a student and an instructor.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. `hourly_minor` begins at 0 and `lessons` at 1.
- **Times, days and months** come only in the forms above, and they have to exist in the calendar and on the clock. A time can have any minute. In a pair of `start` and `end`, `start` is before `end`. A birth date is any real day. Anything else is a `400`.
- **A word from a list,** such as a gearbox or a result, is one of those written here. Any other is a `400`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /students/{id}/purchases`, `POST /lessons` and `POST /exams`. It holds a text of 1 to 200 characters that the app makes up for each new request. That text, the caller and which of these three calls it is are what tells that a call has already come: the rest of the call does not count for this, and the same text from another caller is another call. What has to happen with a call that comes again is in the order. If the order says that it gets back what the first one made, it gets it with the same status as the first time, also when the two arrive at the same moment. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field or a question in the address is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

What belongs to others is answered as if it did not exist, with `404`. An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Instructor:** `{"id", "name", "gearbox", "hourly_minor"}`. `gearbox` is `manual` or `automatic`. `hourly_minor` is what the instructor is paid for an hour.

**Student:** `{"id", "name", "birth_date", "gearbox", "credits", "exams"}`. `gearbox` as above. `credits` is a whole number. `exams` is the list of their exams, earliest `day` first.

**Purchase:** `{"id", "student_id", "lessons", "price_minor"}`

**Opening,** a time when an instructor can teach: `{"id", "instructor_id", "start", "end"}`

**Lesson:** `{"id", "student_id", "instructor_id", "status", "start", "end", "note"}`. `status` is `booked`, `cancelled`, `done` or `missed`. `note` is `null` until one is written.

**Exam:** `{"id", "student_id", "status", "day"}`. `status` is `booked` (no result yet), `passed` or `failed`.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /instructors` | admin | `{"name", "gearbox", "hourly_minor": 1500}` | `201`, the instructor and also `api_key` |
| `POST /students` | admin | `{"name", "birth_date": "2001-05-10", "gearbox"}` | `201`, the student and also `api_key` |
| `GET /students/{id}` | student, instructor, admin | | The student |
| `POST /students/{id}/purchases` | admin | `{"lessons": 3}`, how many lessons are bought | `201`, the purchase |
| `POST /openings` | instructor | `{"start", "end"}`. It is for the instructor who calls | `201`, the opening |
| `GET /instructors/{id}/free?day=2031-05-10` | student, instructor, admin | `day` has to come | `{"free": [...]}`: the times at which the free hours of that day begin, earliest first |
| `POST /lessons` | student, admin | `{"instructor_id", "start"}`, and also `student_id` when it is admin. From a student, `student_id` is ignored | `201`, the lesson |
| `GET /lessons?from=2031-05-01&to=2031-05-31` | student, instructor | `from` and `to` have to come, and both days are inside | `{"lessons": [...]}`, the caller's own |
| `POST /lessons/{id}/cancel` | student, instructor, admin | Nothing | The lesson |
| `POST /lessons/{id}/mark` | instructor | `{"result": "done", "note": "..."}`. `result` is `done` or `missed`. `note` can be left out or be `null` | The lesson |
| `POST /exams` | student, admin | `{"day"}`, and also `student_id` when it is admin. From a student, `student_id` is ignored | `201`, the exam |
| `POST /exams/{id}/result` | admin | `{"passed": true}`, `true` or `false` | The exam |
| `GET /reports/instructors?month=2031-05` | admin | `month` has to come | `{"month", "instructors": [{"instructor_id", "name", "done", "missed", "pay_minor"}]}`. `done` and `missed` are counts of lessons |

These calls stay exactly as they are here. If the screens need something more, add it beside.
