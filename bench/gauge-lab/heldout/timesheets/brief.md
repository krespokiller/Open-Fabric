# Timesheets for our small company

We have about forty people in a workshop and three shops. Today they write their hours on paper, the managers sign the papers, and one person spends two days a month turning them into pay. Build the service that replaces the paper, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will pay people from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each worker and each manager uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Times are written like `2031-05-10T18:20:00Z`, days like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

A person is always returned as `{"id", "name", "role", "manager_id", "hourly_minor", "holidays_left"}`. For a manager the last three are `null`.

A shift is always returned as `{"id", "worker_id", "status", "start", "end", "break_minutes", "worked_minutes", "night_minutes", "note"}`.

A holiday is always returned as `{"id", "worker_id", "status", "from", "to", "days"}`.

The month of a worker is always returned as `{"worker_id", "month", "closed", "worked_minutes", "night_minutes", "overtime_minutes", "holiday_days", "pay_minor"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a manager from `{"name", "role": "manager"}`, or a worker from `{"name", "role": "worker", "manager_id", "hourly_minor": 1500, "holiday_days": 10}`. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, their manager, admin | Returns the person, without the key |
| `POST /shifts` | worker | Types in a shift from `{"start", "end", "break_minutes": 30}`. Our app sends an `Idempotency-Key` header with every new shift. Returns `201` with the shift, with status `sent` |
| `GET /shifts?month=2031-05` | worker, manager | Returns `{"shifts": [...]}` with all the shifts of that month, whatever their status, earliest `start` first. A worker gets their own, a manager gets those of all their workers |
| `GET /shifts/{id}` | the worker, their manager, admin | Returns the shift |
| `PUT /shifts/{id}` | the worker | Corrects a `sent` or `returned` shift, from the same three fields. Returns it, with status `sent` |
| `POST /shifts/{id}/review` | the manager of the worker | From `{"decision": "approve"}` or `{"decision": "return", "note": "Which day?"}`. Returns the shift, with status `approved` or `returned` |
| `POST /holidays` | worker | Books days off from `{"from": "2031-05-10", "to": "2031-05-14"}`. Our app sends an `Idempotency-Key` header with every new holiday. Returns `201` with the holiday, with status `booked` |
| `POST /holidays/{id}/cancel` | the worker, their manager | Cancels a `booked` holiday and returns it, with status `cancelled` |
| `GET /workers/{id}/months/{month}` | the worker, their manager, admin | Returns the month of that worker, as it stands now |
| `POST /workers/{id}/months/{month}/close` | admin | Closes the month of that worker and returns it |
| `GET /reports/payroll?month=2031-05` | admin | Returns `{"month", "workers", "worked_minutes", "holiday_days", "pay_minor"}`, as explained below |

**Weeks and months.** Our weeks go from Monday to Sunday. A shift belongs whole to the day on which it starts, also when it ends on the next day. We never split a week between two months: all the days of a week belong to the month of its Monday. For example, Sunday 2026-03-01 belongs to `2026-02`. This is what "month" means everywhere in this service, for shifts and for holidays.

**Shifts.** People type in a shift after it has ended, sometimes months later. It starts and ends on a whole minute and lasts at most 12 hours from `start` to `end`. If it lasts more than 6 hours from `start` to `end`, the break is at least 30 minutes. Two shifts of the same worker never overlap, but one can start at the minute the other ends. `worked_minutes` is the time from `start` to `end` minus the break, and a worker can have at most 50 worked hours in a week. All the shifts of the worker count for these limits, whatever their status, and a corrected shift has to respect them too. `night_minutes` are the minutes of the shift between 22:00 and 06:00. The break never reduces them, because we do not ask when it was.

**Review.** A manager approves a shift that is `sent`. They can return one that is `sent` or already `approved`, always with a note that says why. The worker sees it in `note`, which is `null` in any shift that is not `returned`.

**Holidays.** `days` is the number of days from Monday to Friday between `from` and `to`, both included, and there has to be at least one. People also book days that have already passed, when they forgot to ask. A worker cannot book more days than their `holidays_left`. Two booked holidays of the same worker never share a day, and no shift starts on any day between `from` and `to` of a booked holiday of that worker, weekends included: whichever comes second is refused. A cancelled holiday counts for nothing.

**Earning holidays.** A worker starts with the `holiday_days` we give them. After that, each closed month earns 1 day for every complete 60 hours worked in it. The hours left over are lost, they do not pass to another month. So `holidays_left` is the days at the start, plus the days earned, minus the days of the booked holidays.

**Pay.** The month of a worker counts the `approved` shifts and the booked holidays. Overtime is the worked time over 40 hours in a week, week by week. `pay_minor` adds up `hourly_minor` for each hour worked, the same for 8 hours for each day of holiday, 25% of `hourly_minor` more for each night hour, and 50% more for each hour of overtime. An hour can have both extras. Holidays are paid, but they are not worked time: they do not count for overtime, for the 50 hours or for earning days. Part of an hour pays its part, and the only rounding is at the end, on the pay of the whole month, to the nearest cent, with half a cent up. For example, a worker with 1500 an hour who worked 42 hours in one week, 2 of them at night, and had one day of holiday in another week of that month, gets 63000 + 12000 + 750 + 1500 = 77250.

**Closing.** We close a month worker by worker, and only when all the shifts of that worker in that month are `approved`. After that nothing in it changes: no shift or holiday with a day in that month can be added, corrected, moved into it, returned or cancelled.

**Report.** It covers the workers whose month is already closed. `workers` is how many they are, and the other fields are the sums of the same fields of those months.
