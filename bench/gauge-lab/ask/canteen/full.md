# Lunches for our school canteen

We cook lunch for about three hundred children. Today the families send paper slips and the office keeps their money in a notebook. Build the service that replaces the paper, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. Families trust us with their money and their children, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Callers send `Authorization: Bearer <key>`: our back office uses `ADMIN_KEY`, and each family and each cook uses the `api_key` they got when their account was created. Ids can be numbers or strings. A call that works answers `200`, unless the table says `201`. Days are written like `2031-05-10` and months like `2031-05`, always in UTC, and a day ends at midnight UTC.

## What we need

An account is always returned as `{"id", "name", "role", "discount_percent", "balance_minor"}`. For a cook the last two are `null`.

A child is always returned as `{"id", "family_id", "name", "class", "vegetarian", "allergens"}`.

A menu is always returned as `{"day", "status", "dishes"}`, and each dish in it as `{"id", "name", "vegetarian", "allergens", "price_minor", "portions", "portions_left"}`.

A meal is always returned as `{"id", "child_id", "dish_id", "day", "status", "price_minor"}`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /accounts` | admin | Creates a cook from `{"name", "role": "cook"}`, or a family from `{"name", "role": "family", "discount_percent": 20}`. Returns `201` with the account and its `api_key` |
| `GET /accounts/{id}` | that family or cook, admin | Returns the account, without the key |
| `POST /accounts/{id}/payments` | admin | Records money a family brings, from `{"amount_minor": 5000}`. Returns `201` with the account |
| `POST /children` | family | Registers a child from `{"name", "class": "3B", "vegetarian": false, "allergens": ["milk"]}`. Returns `201` with the child |
| `PUT /children/{id}` | the family | Changes the child, from the same four fields, and returns it |
| `PUT /menus/{day}` | cook | Writes the whole menu of a day, or replaces it, from `{"status": "draft", "dishes": [{"name", "vegetarian", "allergens", "price_minor": 450, "portions": 80}]}`. The status is `draft` or `published`. Returns the menu |
| `GET /menus/{day}` | family, cook, admin | Returns the menu |
| `POST /menus/{day}/cancel` | admin | Cancels a `published` menu and returns it, with status `cancelled` |
| `POST /meals` | family, admin | Orders a meal for a child from `{"child_id", "dish_id"}`. Returns `201` with the meal, with status `ordered` |
| `POST /meals/{id}/cancel` | the family, admin | Cancels a meal and returns it, with status `cancelled` |
| `POST /meals/{id}/serve` | cook | Records that the child has collected the meal and returns it, with status `served` |
| `GET /kitchen/{day}` | cook, admin | Returns `{"day", "meals": [...]}` |
| `GET /accounts/{id}/statement?month=2031-05` | that family, admin | Returns `{"month", "meals": [...], "spent_minor", "payments_minor"}` |

**Families and children.** Each family registers its own children. The discount is a whole percentage from 0 to 75. A family can register at most 6 children. A child can have no allergens or several. The only allergens are `gluten`, `milk`, `eggs`, `fish`, `nuts`, `peanuts` and `soy`, and any other word is refused. When a family changes a child, the meals already ordered stay as they are. A family that asks for something of another family gets `404`, as if it did not exist.

**Money.** Each family has one balance for all its children, which starts at zero; payments add to it. We accept payments from 500 to 50000 cents, both included. Our app sends an `Idempotency-Key` header with every payment and every order: the same key again from the same caller counts only once and gets the first answer again, and with other data it is refused.

**Menus.** Each day has one menu, and any cook can write it. A menu can be written or published for today or a later day, never for a day that has passed. It has from 1 to 4 dishes, also while it is a draft. It cannot be published without at least one vegetarian dish. Families do not see a draft: for them that day has no menu yet and the answer is `404`. Once it is published, a menu can no longer be changed or go back to draft.

**Orders.** Meals are ordered from the dishes of a `published` menu. Each order takes one of the `portions` of the dish, and when none is left it can no longer be ordered, however many orders arrive at once. A family can order until two days before the day of the meal, that day included, and the office until the day of the meal itself. Nobody can order for a day more than 60 days from today. A child can have only one meal a day. An order is refused if the dish contains any of the allergens of the child. A vegetarian child can only have vegetarian dishes, and the other children can have any dish.

**Prices.** A meal costs the `price_minor` of its dish minus the discount of the family, and we take it from the balance when the meal is ordered. From the third meal of a family for the same day onwards, each meal costs half of that. The price is rounded only once, at the end, to the nearest cent, with half a cent up: for example, a dish of 450 with a discount of 15% costs 383. The `price_minor` of a meal is fixed when it is ordered and never changes afterwards. An order can leave the balance below zero, down to -1000 cents, and is refused if it would go lower.

**Cancelling a meal.** Children fall ill, so meals can be cancelled one by one, each only once. A meal cancelled before its day gives its whole price back to the balance, and one cancelled on the day itself gives nothing back. After its day, a meal that nobody collected stays `ordered`, is still paid for and can no longer be cancelled. A meal that the office ordered can only be cancelled by the office. For any later order, a cancelled meal counts as if it had never existed, and its portion is free for anybody.

**Serving.** Any cook can serve any child. A meal can only be served on its own day. Only an `ordered` meal can be served, so a second try with the same meal is refused. Serving is final: a `served` meal can be neither cancelled nor set back to `ordered`.

**Closed days.** When the school has to close, the office cancels the menu of that day. All the meals of that menu that are still `ordered` become `cancelled` and give their whole price back. The office can do this until the day itself, that day included, but not once a meal of that day has been served. A cancelled menu stays cancelled, and no new menu can be written for that day.

**Kitchen list.** Each of its `meals` is `{"meal_id", "child_name", "class", "dish_name", "allergens", "status"}`, where `allergens` are those of the child. They are the ones the child has now, not the ones from when the meal was ordered. The list goes by `class` and then by the name of the child, both in alphabetical order. The list has the `ordered` and `served` meals, never the cancelled ones.

**Statement.** `meals` are the meals of the family in that month, `spent_minor` is what it paid for them minus what we gave back, and `payments_minor` is the sum of the payments recorded that month. A meal belongs to the month of its day, also when it was ordered or cancelled in another month. The `meals` include the cancelled ones. The `meals` go from the earliest day to the latest and, inside a day, in the order in which they were ordered.
