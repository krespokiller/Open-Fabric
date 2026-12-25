# Gaps

Three things the brief asks for that the engine cannot do exactly. Everything else in the brief is built and was tested with real calls.

## 1. The statement does not repeat the month

Brief: `GET /accounts/{id}/statement?month=2031-05` returns `{"month", "meals", "spent_minor", "payments_minor"}`.

Why: a view can only return values read from the records. It cannot repeat a query parameter in its answer.

What the service does instead: it returns `meals`, `spent_minor` and `payments_minor` for the month asked, and omits the `month` key. The month is the one the caller sent, so it is already known to them.

## 2. Ids sent as strings in a request body

Brief: "Ids can be numbers or strings."

Why: the engine reads an id in a JSON body only as a number. Ids in the URL path accept both.

What the service does instead: ids in the path (`/accounts/5`, `/meals/5/cancel`) accept a number or a string. In a body, `child_id` and `dish_id` must be numbers; a string gets `400` with `bad_input`. Every answer gives ids as numbers.

## 3. A day that has never had a menu

Brief: `GET /kitchen/{day}` returns `{"day", "meals": [...]}`.

Why: the view answers from the record of that day, and that record exists only once a menu has been written for the day. For a day with no menu there is no record to answer from, and the engine has no way to produce the day from nothing.

What the service does instead: for a day with no menu it answers `404` with `not_found`. For a day with a menu, the list is complete and is `[]` when no meal is ordered. The family's `GET /menus/{day}` already answers `404` for a day with no menu, which is what the brief asks there.
