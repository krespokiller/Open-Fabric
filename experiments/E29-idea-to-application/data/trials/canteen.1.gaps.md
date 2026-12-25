# Gaps

Things the brief asks for that the engine cannot do exactly, and what the service does instead.

## 1. The statement does not repeat `month`

`GET /accounts/{id}/statement?month=2031-05` answers `{"meals", "spent_minor", "payments_minor"}`. The brief also lists `"month"` in the answer. The engine can only show values read from records, and the month comes from the query, so there is nothing to show. The client already knows the month it asked for.

## 2. A day with no menu is `404`, not an empty kitchen list

`GET /kitchen/{day}` returns `{"day", "meals"}` only when a menu exists for that day, because the engine reads `day` from that menu. For a day with no menu (no meals can exist for it) the answer is `404 not_found`, not `{"day": "...", "meals": []}`. Same for `GET /menus/{day}` when there is no menu the family can see.

## 3. Idempotency-Key is optional, not enforced

Payments and orders honour `Idempotency-Key` exactly as the brief describes: the same key from the same caller counts once and gets the first answer; the same key with other data is refused with `409 repeat_differs`. But a payment or order sent **without** the header is accepted, because the engine's repeat-key rule has `required: false`. The brief says the app always sends the header, so it may want it enforced. That is one line in `order.json` (`"required": true` in `repeat_keys`), not done here, because it would also refuse any caller that does not send it.

## 4. Dish ids belong to one version of a menu

The engine can only create one record per dish, with its own id, when a menu is created. So each `PUT /menus/{day}` creates a new version of that day's menu with new dish ids; the previous version is marked as no longer current and stays in the database unseen. Once a menu is published its dish ids never change. Until then, a cook who rewrites a draft gets new dish ids.

## 5. Error codes are chosen by us

The brief gives statuses for most refusals but not codes or messages. The service uses codes such as `TOO_LATE`, `SOLD_OUT`, `ALLERGEN`, `NOT_VEGETARIAN`, `MENU_LOCKED`, `NOT_ENOUGH_CREDIT`, `TOO_MANY_CHILDREN`, `DAY_PASSED`, `MEAL_SERVED`. The office can rename them in `order.json` without other changes.

## 6. Decisions the brief did not settle

- Families can see **cancelled** menus (with status `cancelled`); only drafts are hidden from them.
- `allergens` is required when a child is changed, and `null` is refused when a child is registered (an omitted list means no allergens).
- A child is always changed with all four fields (`name`, `class`, `vegetarian`, `allergens`).
