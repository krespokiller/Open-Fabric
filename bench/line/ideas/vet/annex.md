# Technical annex: the server of the clinic

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. The clinic will treat animals and charge people from what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The front desk ("admin" below) uses `ADMIN_KEY`. Each owner and each vet uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing (an owner where a vet is asked for, for example), is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents (pesewas), in fields that end in `_minor`.
- **Days** are written `2031-05-10` and moments `2031-05-10T18:30:00Z`, always in UTC. "Today" is the current day in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, is not known yet, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

This is every field that a call takes, in a body or in the address. What is written here is all that the format asks of it. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

| Field | In | Exact form | Example |
| --- | --- | --- | --- |
| `name` (person, pet, medicine) | people, pets, medicines | Text of 1 to 200 characters | `"Kofi Annan"` |
| `role` | people | `"owner"` or `"vet"` | `"vet"` |
| `visit_minor` | people | The fee of a vet: whole number of cents from 0 to 100000000. It has to come for a vet; for an owner it is left out and ignored | `4000` |
| `species` | pets | Text of 1 to 200 characters | `"dog"` |
| `price_minor` | medicines, deliveries | Whole number of cents from 0 to 100000000 | `1250` |
| `stock` | medicines | Whole number of units from 0 to 1000000 | `40` |
| `repeat_days` | medicines | Only for a vaccine: whole number of days from 1 to 36500. For anything else it is `null` or left out | `365` |
| `units` | deliveries | Whole number from 1 to 1000000 | `20` |
| `pet_id` | appointments | The id of a pet | `12` |
| `vet_id` | appointments | The id of a vet. A vet sends their own too | `3` |
| `start` | appointments | A moment: day, hour, minutes and seconds in UTC, with the `Z`, and no decimals | `"2031-05-10T18:30:00Z"` |
| `vaccine_id` | appointments | The id of a medicine that is a vaccine. It can be `null` or left out: no vaccine | `5` |
| `result` | finish | `"done"` or `"missed"` | `"done"` |
| `note` | finish, with `"done"` | Text of 1 to 2000 characters, or `null` or left out | `"Ear infection"` |
| `medicines` | finish, with `"done"` | A list of at most 100 objects `{"medicine_id", "quantity"}`. It can be empty | `[{"medicine_id": 8, "quantity": 2}]` |
| `medicine_id` | each line of `medicines` | The id of a medicine | `8` |
| `quantity` | each line of `medicines` | Whole number of units from 1 to 1000000 | `2` |
| `amount_minor` | payments | Whole number of cents from 1 to 1000000000000000 | `5000` |
| `day` | `GET /appointments?day=` | A day, without hour. It has to come | `2031-05-10` |
| `until` | `GET /vaccines/due?until=` | A day, without hour. It has to come | `2031-06-30` |

- **A field that is missing, `null` or of another type** is a `400`, except where the table says that it can be.
- **With `"missed"`,** `note` and `medicines` are not needed and are ignored.
- **Texts** can have letters of any alphabet, figures, signs, quotes and spaces, and are not checked against any outside standard. They are kept and given back as they were sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut.
- **Numbers** are JSON numbers without decimals, not texts.
- **Days and moments** come only in the forms above, and they have to exist in the calendar and on the clock. Anything else is a `400`. As a format, `start`, `day` and `until` take any day or moment, past, today or to come, at any hour and minute, however far (years 1900 to 9999). Where the business refuses one, the order says so, and it is a `409`. Everything else happens at the moment when the call arrives, by the clock of the server.
- **What is not in the table,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our apps send with `POST /appointments`, `POST /medicines/{id}/deliveries` and `POST /bills/{id}/payments`. It holds a text of 1 to 200 characters that the app makes up for each new one. That text and the caller are what tells that a call has already come (the front desk is one caller), and the same text from another caller is another call. The address and the body are what the call holds. What has to happen with a call that comes again is in the order; where it is answered with what the first one made, the status is `200` or `201`, and where it is refused, `409`. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller may not make this call, or not on this thing (`404` is as good for a thing of somebody else) |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role", "visit_minor"}`. `visit_minor` is `null` for an owner.

**Pet:** `{"id", "owner_id", "name", "species", "vaccines"}`. `vaccines` has one `{"medicine_id", "given_on", "due_on"}` for every dose given, in the order that the order of the business gives; `given_on` and `due_on` are days.

**Medicine:** `{"id", "name", "price_minor", "stock", "repeat_days"}`. `repeat_days`: the days until the next dose, `null` for what is not a vaccine.

**Appointment:** `{"id", "pet_id", "vet_id", "status", "start", "end", "vaccine_id", "note", "bill_id"}`. `status`: `booked`, `done`, `missed` or `cancelled`. `start`, `end`: moments. `bill_id`: the bill of this appointment, `null` while there is none.

**Bill:** `{"id", "owner_id", "appointment_id", "status", "visit_minor", "lines", "net_minor", "vat_minor", "total_minor", "paid_minor"}`, with `lines` as `{"medicine_id", "quantity", "unit_minor"}`. `status`: `open` or `paid`. `visit_minor`: what is charged for the visit itself. `net_minor`: the sum before the tax; `vat_minor`: the tax; `total_minor`: with the tax; `paid_minor`: what has been paid.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | admin | `{"name", "role", "visit_minor"}` | `201`, the person and also `api_key` |
| `POST /pets` | owner | `{"name", "species"}` | `201`, the pet |
| `GET /pets/{id}` | owner, vet, admin | | The pet |
| `POST /medicines` | admin | `{"name", "price_minor", "stock", "repeat_days"}` | `201`, the medicine |
| `POST /medicines/{id}/deliveries` | admin | `{"units", "price_minor"}`, the units that came and the price from now on | `201`, the medicine |
| `GET /medicines` | owner, vet, admin | | `{"medicines": [...]}` |
| `POST /appointments` | owner, vet | `{"pet_id", "vet_id", "start", "vaccine_id"}` | `201`, the appointment |
| `GET /appointments?day=2031-05-10` | owner, vet, admin | | `{"appointments": [...]}`, those that start on that day |
| `POST /appointments/{id}/cancel` | owner, vet | Nothing | The appointment |
| `POST /appointments/{id}/finish` | vet | `{"result": "done", "note", "medicines"}` or `{"result": "missed"}` | The appointment |
| `GET /vaccines/due?until=2031-06-30` | vet, admin | | `{"vaccines": [{"pet_id", "pet_name", "owner_id", "medicine_id", "due_on"}]}` |
| `GET /bills` | owner, admin | | `{"bills": [...]}` |
| `POST /bills/{id}/payments` | admin | `{"amount_minor"}`, money received at the desk | `201`, the bill |

These calls stay exactly as they are here. If the screens need something more, add it beside.
