# Technical annex: the server of the library

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Members will be charged from its numbers, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each librarian and each member uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents (bututs), in fields that end in `_minor`.
- **Days** are written `2031-05-10` and months `2031-05`, always in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come.** One that is missing, `null` or of another type is a `400`, except where `null` is said to be a value.
- **Texts:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names of people and of titles can repeat.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. `price_minor` is from 0 to 100000000, `copies` from 1 to 1000, and `amount_minor` from 1.
- **Days and months** come only in the forms above, and they have to exist in the calendar. Anything else is a `400`, also in the address.
- **Dates.** A call gives only these: `day` of `POST /day` and `month` of the report. Both take any day or month that exists, past, current or to come by the clock of the server, however far. Which days are refused when one is opened is in the order. No other call says when something happened: it happens on the day that the order says, and no day here is compared with the clock of the server.
- **A word from a list,** such as a role, a kind or an outcome, is one of those written here. Any other is a `400`.
- **`for_children`** is `true` or `false`.
- **`guardian_id`** is the id of a person, or `null` when there is none. It comes for every member.
- **`search`** in the address can be left out. It is taken as plain text: no character in it has a special meaning. How it is matched is in the order.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that the desk program sends with `POST /people/{id}/payments`. It holds a text of 1 to 200 characters that the program makes up for each new payment. That text and the member in the address are what tells that a call has already come, and the same text for another member is another call. The rest of the call does not count for this. What has to happen with a call that comes again is in the order; where the first answer is given again, it has the same status and the same body as the first time. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call, or what they ask for is not for them |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "kind", "guardian_id", "open_loans", "owed_minor"}`

- `role`: `librarian` or `member`.
- `kind`: `adult` or `child`. `open_loans`: how many loans are open. `owed_minor`: what they owe. The last four fields are `null` for a librarian.

**Title:** `{"id", "name", "author", "for_children", "price_minor", "copies", "waiting"}`

- `copies`: a list of `{"id", "status"}`, one for each copy, each with an id of its own. `status` is `available` (on the shelf), `lent`, `held` or `lost`.
- `waiting`: how many reservations of the title are `waiting`.

**Loan:** `{"id", "member_id", "title_id", "copy_id", "status", "lent_on", "due_on", "closed_on", "renewals", "charge_minor"}`

- `status`: `open`, `returned` or `lost`. `lent_on`, `due_on`, `closed_on`: days; `closed_on` is `null` while the loan is open. `renewals`: how many times it was renewed. `charge_minor`: what the loan costs the member.

**Reservation:** `{"id", "member_id", "title_id", "status", "reserved_on", "copy_id", "collect_by"}`

- `status`: `waiting`, `ready`, `collected`, `cancelled` or `expired`. `reserved_on`: a day. `copy_id` and `collect_by`, the copy held for it and the last day to take it, are `null` while there is none.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /day` | admin | `{"day"}` | `{"day"}` |
| `POST /people` | admin | `{"name", "role": "librarian"}` or `{"name", "role": "member", "kind": "adult", "guardian_id": null}` | `201`, the person and also `api_key` |
| `GET /people/{id}` | member, librarian, admin | | The person |
| `GET /people/{id}/activity` | member, librarian, admin. `{id}` is that of a member | | `{"loans": [...], "reservations": [...]}` of that member |
| `POST /people/{id}/payments` | librarian. `{id}` is that of a member | `{"amount_minor": 300}`, money just handed in | `201`, the person |
| `POST /titles` | librarian, admin | `{"name", "author", "for_children": false, "price_minor": 1800, "copies": 3}` | `201`, the title |
| `GET /titles?search=sea` | member, librarian, admin | | `{"titles": [...]}` |
| `POST /loans` | librarian | `{"member_id", "copy_id"}` | `201`, the loan |
| `POST /loans/{id}/renew` | member, librarian | Nothing | The loan |
| `POST /loans/{id}/close` | librarian, admin | `{"outcome": "returned"}` or `{"outcome": "lost"}` | The loan, with that status |
| `POST /reservations` | member | `{"title_id"}` | `201`, the reservation |
| `POST /reservations/{id}/cancel` | member, librarian | Nothing | The reservation |
| `GET /reports/month?month=2031-05` | admin | `month` has to come | `{"month", "loans", "charged_minor", "paid_minor"}`: how many loans, how much was added to what members owe, and how much they paid |

These calls stay exactly as they are here. If the screens need something more, add it beside.
