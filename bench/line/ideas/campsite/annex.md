# Technical annex: the server of the campsite

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Guests will pay what it says, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each guest and each receptionist uses the `api_key` that is returned when they are created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role. "reception" below is somebody who works at reception.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Days** are written `2031-05-10`. "Today" is the current day in UTC. Answers use exactly the same form.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come.** One that is missing, `null` or of another type is a `400`.
- **Texts:** any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent, capitals and spaces included. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat: two people or two pitches can have the same one.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. `max_people` is from 1 to 1000, `night_minor` from 0 to 100000000, `adults` and `children` from 0, `amount_minor` and the `people` of a search from 1.
- **Days** come only in the form above, and they have to exist in the calendar. Anything else is a `400`, also in the address.
- **Dates.** A call gives only these: `from` and `to` of a stay, when it is booked or changed, `from` and `to` of a search, and the `{day}` of `GET /days/{day}`. For those of a stay, the order says which days are refused. Those of a search and `{day}` take any day, past, today or to come. A stay is for the days that it gives, whenever it is written down. No call says when something happened: a booking, a change, an arrival, a departure, a cancellation, a payment or a refund happens at the moment when the call arrives, by the clock of the server.
- **A word from a list,** such as a role, a kind, an extra or a type of money, is one of those written here. Any other is a `400`.
- **`extras`** is a list, maybe empty, of `electricity`, `second_tent` and `dog`, with no word twice. In answers their order does not matter.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /stays` and with `POST /stays/{id}/payments`. It holds a text of 1 to 200 characters that the app makes up for each new booking or each new money written down. That text and the caller are what tells that a call has already come, and the same text from another caller is another call. The address and the body are what is inside the call. What has to happen with a call that comes again is in the order; where the first answer is given again, it has the same status and the same body as the first time. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Person:** `{"id", "name", "role"}`, where `role` is `guest` or `reception`.

**Pitch:** `{"id", "name", "kind", "max_people", "night_minor"}`. A cabin is a pitch too.

- `kind`: `tent`, `caravan` or `cabin`. `max_people`: how many people fit. `night_minor`: its price for a night.

**Stay:** `{"id", "guest_id", "pitch_id", "status", "from", "to", "nights", "adults", "children", "extras"}`

- `status`: `booked`, `arrived`, `left` or `cancelled`.
- `from`: the day of the first night. `to`: the day on which they leave. `nights`: how many nights lie between them.

**Bill:** `{"stay_id", "pitch_minor", "people_minor", "extras_minor", "total_minor", "paid_minor", "due_minor"}`

- `pitch_minor`, `people_minor`, `extras_minor`: its three parts. `total_minor`: the whole.
- `paid_minor`: what has been paid, less what has been given back. `due_minor`: `total_minor` minus `paid_minor`, below 0 when the campsite owes the guest.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /people` | reception, admin | `{"name", "role": "guest"}` or `{"name", "role": "reception"}` | `201`, the person and also `api_key` |
| `POST /pitches` | admin | `{"name", "kind": "tent", "max_people": 6, "night_minor": 2400}` | `201`, the pitch |
| `GET /pitches/free?from=2031-05-10&to=2031-05-14&people=4` | guest, reception, admin | All three have to come | `{"pitches": [...]}` |
| `POST /stays` | guest, reception, admin | `{"pitch_id", "from", "to", "adults": 2, "children": 1, "extras": ["dog"]}`, and also `guest_id` when it is not a guest who calls. From a guest, `guest_id` is ignored | `201`, the stay |
| `GET /stays` | guest | | `{"stays": [...]}`, those of the guest who calls |
| `GET /stays/{id}` | guest, reception, admin | | The stay |
| `PUT /stays/{id}` | guest, reception, admin | `{"from", "to", "adults", "children", "extras"}`: the stay as it has to be. The pitch is not changed by this call | The stay |
| `POST /stays/{id}/cancel` | guest, reception, admin | Nothing | The stay |
| `POST /stays/{id}/arrive` | reception, admin | Nothing | The stay |
| `POST /stays/{id}/leave` | reception, admin | Nothing | The stay |
| `GET /stays/{id}/bill` | guest, reception, admin | | The bill as it is now |
| `POST /stays/{id}/payments` | reception, admin | `{"type": "payment", "amount_minor": 5000}`, money just paid at the desk, or the same with `"type": "refund"`, money just given back | `201`, the bill |
| `GET /days/{day}` | reception, admin | | `{"day", "arrivals", "departures", "sleeping"}`: two lists of stays and a number of people |

These calls stay exactly as they are here. If the screens need something more, add it beside.
