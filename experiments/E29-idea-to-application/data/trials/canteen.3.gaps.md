# Gaps

Things the brief asks for that the engine cannot do exactly, and what the service does instead.

1. **Statement: the `month` field is not in the answer.**
   Brief: `GET /accounts/{id}/statement?month=2031-05` returns `{"month", "meals", "spent_minor", "payments_minor"}`.
   Why: an answer can only show data stored in records. It cannot repeat a value the caller sent in the query.
   Instead: the answer has `meals`, `spent_minor` and `payments_minor`. The `month` key is left out. The caller already knows the month it asked for.

2. **Kitchen list: the `day` field comes from the menu, and a day without a menu answers 404.**
   Brief: `GET /kitchen/{day}` returns `{"day", "meals": [...]}`.
   Why: the same as gap 1. The `day` value can only be read from a record.
   Instead: `day` is taken from the menu of that day. If there is no menu for that day, the answer is `404 not_found`, not `{"day": ..., "meals": []}`.

3. **Dish ids change each time a draft menu is rewritten.**
   Brief: `PUT /menus/{day}` replaces the whole menu, and dishes have an `id`.
   Why: a list of dishes can be created with its parent but cannot be replaced on an existing record. So every PUT creates a new menu version with new dish ids.
   Instead: the old draft becomes `replaced` and is hidden from everybody. Only the current version is shown. A menu that is `published` or `cancelled` is never rewritten, so its dish ids stay the same.

4. **Refusal statuses are chosen by the engine, the brief gives none.**
   Business refusals (sold out, too late, already ordered, wrong state, menu locked) answer `409`. Refusals about the content of an order (vegetarian child, allergen in the dish, menu not published) answer `400`. Access refusals answer `403`, and records that are not visible to the caller answer `404`.

Decisions the brief leaves open (not gaps, but the client should know them):

- Families see `published` and `cancelled` menus. They do not see drafts.
- Cooks can see all children (name, class and allergens), because the kitchen list needs them. Families see only their own children.
- A meal cancelled by the office (closed day) gives its full price back on any day, including the day itself. A meal cancelled by a family or by the office on the day of the meal gives nothing back.
