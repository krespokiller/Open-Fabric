# Loans for our public library

We are a small public library with two thousand members. Loans and reservations live in a card box, and we lose track of who has what and who owes what. Build the service that replaces it, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will charge people from its numbers, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each librarian and each member uses the `api_key` they got when they were created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Days are written like `2031-05-10` and months like `2031-05`, always in UTC.

## What we need

A person is always returned as `{"id", "name", "role", "kind", "guardian_id", "open_loans", "owed_minor"}`. For a librarian the last four are `null`.

A title is always returned as `{"id", "name", "author", "for_children", "price_minor", "copies", "waiting"}`. `copies` is a list of `{"id", "status"}`, and `waiting` is how many reservations are `waiting` for it.

A loan is always returned as `{"id", "member_id", "title_id", "copy_id", "status", "lent_on", "due_on", "closed_on", "renewals", "charge_minor"}`.

A reservation is always returned as `{"id", "member_id", "title_id", "status", "reserved_on", "copy_id", "collect_by"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /day` | admin | Opens a library day from `{"day": "2031-05-10"}` and returns `{"day"}` |
| `POST /people` | admin | Creates a librarian from `{"name", "role": "librarian"}`, or a member from `{"name", "role": "member", "kind": "adult", "guardian_id": null}`. Returns `201` with the person and their `api_key` |
| `GET /people/{id}` | that person, librarian, admin | Returns the person, without the key |
| `GET /people/{id}/activity` | that member, librarian, admin | Returns `{"loans": [...], "reservations": [...]}` of the member |
| `POST /people/{id}/payments` | librarian | Takes a payment from the member, from `{"amount_minor": 300}`. Returns `201` with the person |
| `POST /titles` | librarian, admin | Creates a title from `{"name", "author", "for_children": false, "price_minor": 1800, "copies": 3}`. Returns `201` with the title |
| `GET /titles?search=sea` | anyone with a key | Returns `{"titles": [...]}` with the titles that have that text in `name` or `author`, ignoring capitals, or all without `search` |
| `POST /loans` | librarian | Lends a copy from `{"member_id", "copy_id"}`. Returns `201` with the loan |
| `POST /loans/{id}/renew` | that member, librarian | Renews an `open` loan and returns it |
| `POST /loans/{id}/close` | librarian, admin | Closes a loan from `{"outcome": "returned"}` or `{"outcome": "lost"}`. Returns it, with that status |
| `POST /reservations` | member | Reserves a title from `{"title_id"}`. Returns `201` with the reservation, with status `waiting` |
| `POST /reservations/{id}/cancel` | that member, librarian | Cancels a reservation and returns it, with status `cancelled` |
| `GET /reports/month?month=2031-05` | admin | Returns `{"month", "loans", "charged_minor", "paid_minor"}`, as explained below |

**Library days.** We work by library days, not by the clock, because some mornings we still type in the papers of the day before. The back office opens a day, and everything that happens until it opens another one happens on that day. We skip the days when we are closed, but they count as days like any other. Only a day later than the open one can be opened. Before the first day, only `/people` and `/titles` work.

**Members.** A member is an `adult` or a `child`, and a child always has a `guardian_id`, which is an adult member. A guardian can also see the child and their activity, renew their loans and cancel their reservations. In the activity, `open` loans come before the others, and otherwise the newest loan or reservation comes first. What people read is private: in the activity, a librarian does not get the `returned` loans of a member.

**Titles.** Each copy is `available`, `lent`, `held` at the desk for a member who reserved it, or `lost`. Titles are listed in alphabetical order of `name`, and then of `author`, ignoring capitals. The number in `waiting` is only for librarians and the back office, and a member gets `null`.

**Loans.** An `available` copy can be lent to any member, and a `held` one only to the member it is held for. A loan is late when the library day is after its `due_on`. The `due_on` of a new loan is 21 days after `lent_on`. An adult can have 5 open loans at a time and a child 3. Nobody has two open loans of the same title. A child can only borrow or reserve titles that are `for_children`. A member with a late loan cannot borrow anything else until it is closed, but can still reserve. A member who owes 1000 or more cannot borrow, renew or reserve. Our two desks sometimes serve the same member, or want the same copy, at the same moment, and everything here has to hold then too.

**Renewals.** People renew when they need more time with a book, and `renewals` counts how often. Each renewal moves `due_on` 14 days later than it was. A loan can be renewed twice at most. A loan that is already late cannot be renewed. A loan cannot be renewed while anybody is `waiting` for its title.

**Closing a loan.** A loan is `open` until it is closed, as `returned` when the copy comes back or as `lost` when it will not. Only the back office can close a loan as `lost`. A loan closed as `returned` cannot be closed again. A `lost` loan can be closed once more, as `returned`, if the copy turns up: `charge_minor` is calculated again as for a return on that day, and the difference goes to `owed_minor` and to `charged_minor` of that month, even below 0.

**Charges.** What a loan costs the member is in its `charge_minor`, and it goes to their `owed_minor`. A copy that comes back late has a late charge. It is 25 for each day after `due_on`, the day of the return included. A copy that comes back one or two days late pays nothing, and a later one gets no discount for those days. The late charge of a loan is never more than the `price_minor` of its title. A child pays half of the late charge of an adult, with half a cent rounded down. Nothing is charged before a loan is closed: while it is `open`, `charge_minor` is 0. For a `lost` copy the member pays the `price_minor` of the title and no late charge.

**Payments.** A payment lowers the `owed_minor` of the member. It can be for part of what they owe, but never for more. Our desk app sends an `Idempotency-Key` header with every payment, and a key that comes again for the same member is the same payment: it counts once and gets the same answer.

**Reservations.** Members reserve a title, not a copy. When a copy comes back and there are `waiting` reservations for its title, one of them becomes `ready` and the copy is `held` for it. Otherwise the copy is `available`. The reservation that was made first goes first. A title can only be reserved when none of its copies is `available`. A member can have at most 4 reservations that are `waiting` or `ready`. Nobody can reserve a title that they have on loan, or for which they already have a `waiting` or `ready` reservation.

**Collecting.** `copy_id` and `collect_by` are `null` until the reservation becomes `ready`. It becomes `collected` when the member borrows the copy held for them, and `expired` as soon as a day after `collect_by` is opened. The `collect_by` is 3 days after the day on which the reservation became `ready`. A `held` copy that the member does not take in the end is treated like one that has just come back. A reservation that expires costs the member 100, which goes to their `owed_minor`. Only a `waiting` or `ready` reservation can be cancelled, and that is free.

**Report.** It covers the library days of one month. `loans` is how many loans were made, `charged_minor` is what was added to the debts of the members, and `paid_minor` is what they paid. A renewal does not count as a loan in the report.
