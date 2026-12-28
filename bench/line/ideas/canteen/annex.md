# Technical annex: the server of the school canteen

This is how other programs talk to the server. It goes with the order, which says how the business works. In formats, names and what a field accepts, this annex wins over the order. In how the business works, the order wins: what is allowed, refused, charged and shown is there and not here.

## Setup

An HTTP JSON API in this project, on top of the PostgreSQL database that it is already connected to. Families will trust it with their money and their children, so it has to be ready for production.

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

## In general

- **Who calls.** Callers send `Authorization: Bearer <key>`. The office ("admin" below) uses `ADMIN_KEY`. Each family and each cook uses the `api_key` that is returned when their account is created, and only then. It is the personal code that the order talks about. The key is looked at first, and then the role.
- **Bodies** are JSON objects, in and out. A call with nothing under "In" can come with no body and no `Content-Type`, or with `{}`.
- **Ids** can be numbers or strings, as you prefer. They never change, and we send them back as you gave them. An id that nobody has, or that is of another kind of thing, is something that does not exist, whatever it looks like and also when it comes inside a body.
- **Money** is a whole number of cents, in fields that end in `_minor`.
- **Days** are written `2031-05-10` and months `2031-05`. "Today" is the current day in UTC. Answers use exactly the same forms.
- **Every object always has all its fields.** One that does not apply, or that the caller may not see, is `null`; it is never left out. An amount of nothing is `0`, and a list with nothing in it is `[]`.
- **Lists** come whole in one answer, however long they are. There are no pages.

## What a field accepts

What is written here is all that the format asks of a field. Where the business has a limit of its own, it is in the order, and going past it is a `409`.

- **All the fields under "In" have to come.** One that is missing, `null` or of another type is a `400`.
- **Texts** (names, classes): any text of 1 to 200 characters. It can have letters of any alphabet, figures, signs, quotes and spaces, and it is not checked against any outside standard. It is kept and given back exactly as it was sent. An empty one, one with only spaces and a longer one are a `400`; none is ever cut. Names can repeat.
- **Numbers** are JSON numbers without decimals, not texts, and never above 9007199254740991. `discount_percent` is from 0, `amount_minor` from 1, `price_minor` of a dish from 0 to 100000000 and `portions` from 0 to 1000000.
- **Days** come only in the forms above, and they have to exist in the calendar. Anything else is a `400`, also in the address.
- **Dates.** A call gives only these, all in the address: the `{day}` of the menu calls and of the kitchen list, and the `month` of the statement. All of them take any day or month, past, current or to come, however far (years 2000 to 9999). Where the business refuses something because of the day, the order says so, and it is a `409`. No call says when something happened: everything happens at the moment when the call arrives, by the clock of the server.
- **A word from a list,** such as a role or a status, is one of those written here. Any other is a `400`.
- **`vegetarian`** is `true` or `false`.
- **`allergens`** is a list, maybe empty, of words with no word twice. Each is written as the order names it, in small letters. In answers their order does not matter.
- **`dishes`** is a list of at most 100 objects, each with `name`, `vegetarian`, `allergens`, `price_minor` and `portions`.
- **What is not in the tables below,** a field of a body or a question in the address, is ignored.

## Calls that come again

`Idempotency-Key` is a header that our app sends with `POST /meals` and with `POST /accounts/{id}/payments`. It holds a text of 1 to 200 characters that the app makes up for each new order or new sum of money. That text and the caller are what tells that a call has already come (the office is one caller), and the same text from another caller is another call. The address and the body are what is inside the call. What has to happen with a call that comes again is in the order; where the first answer is given again, it has the same status and the same body as the first time. A refused call is not remembered: sent again with the same text, it is looked at anew. Without the header, the call is a new one. On other calls the header means nothing.

## Status codes and errors

`200` when a call works, or `201` where the table says so. Otherwise:

| Code | When |
| --- | --- |
| `400` | The request is not well formed: the body is not a JSON object, or a field is not what this annex accepts |
| `401` | There is no key, or nobody has it |
| `403` | The caller's role does not make this call |
| `404` | It does not exist. A day that has no menu is something that does not exist |
| `409` | It is well formed, but a rule of the business forbids it |

An error is `{"error": "a sentence that a person can read"}`.

## Objects

**Account:** `{"id", "name", "role", "discount_percent", "balance_minor"}`

- `role`: `family` or `cook`. `discount_percent` and `balance_minor` (the money the family has with the canteen) are `null` for a cook.

**Child:** `{"id", "family_id", "name", "class", "vegetarian", "allergens"}`

**Menu:** `{"day", "status", "dishes"}`, and each dish `{"id", "name", "vegetarian", "allergens", "price_minor", "portions", "portions_left"}`

- `status`: `draft`, `published` or `cancelled`. The dishes come in the order in which the call that wrote them gave them. No two dishes, of any day, have the same id. `portions_left`: how many portions can still be ordered.

**Meal:** `{"id", "child_id", "dish_id", "day", "status", "price_minor"}`

- `status`: `ordered` (waiting to be collected), `served` or `cancelled`.

**Kitchen list:** `{"day", "meals": [{"meal_id", "child_name", "class", "dish_name", "allergens", "status"}]}`. `allergens` are those of the child.

**Statement:** `{"month", "meals": [...], "spent_minor", "payments_minor"}`. `meals` are meals as above. `spent_minor`: what was spent on meals. `payments_minor`: the money brought.

## Calls

| Call | Who | In | Out |
| --- | --- | --- | --- |
| `POST /accounts` | admin | `{"name", "role": "cook"}` or `{"name", "role": "family", "discount_percent": 20}` | `201`, the account and also `api_key`. A new family has a balance of 0 |
| `GET /accounts/{id}` | the family or cook itself, admin | | The account |
| `POST /accounts/{id}/payments` | admin | `{"amount_minor": 5000}`, money brought. `{id}` is that of a family | `201`, the account |
| `POST /children` | family | `{"name", "class": "3B", "vegetarian": false, "allergens": ["milk"]}` | `201`, the child |
| `PUT /children/{id}` | family | The same four fields: the child as it has to be | The child |
| `PUT /menus/{day}` | cook | `{"status": "draft", "dishes": [...]}`, with `status` `draft` or `published`: the whole menu | The menu |
| `GET /menus/{day}` | family, cook, admin | | The menu |
| `POST /menus/{day}/cancel` | admin | Nothing | The menu |
| `POST /meals` | family, admin | `{"child_id", "dish_id"}` | `201`, the meal |
| `POST /meals/{id}/cancel` | family, admin | Nothing | The meal |
| `POST /meals/{id}/serve` | cook | Nothing | The meal |
| `GET /kitchen/{day}` | cook, admin | | The kitchen list |
| `GET /accounts/{id}/statement?month=2031-05` | family, admin | `month` has to come | The statement |

These calls stay exactly as they are here. If the screens need something more, add it beside.
