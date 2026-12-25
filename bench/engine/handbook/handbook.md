# Work sheet: from a brief to order.json (norm 1.1)

Write `order.json` from this sheet; open `norm.md` only at the section (§) that a line names. The examples are one invented club with darkrooms.

**Try it.** Start the engine with `ORDER_FILE`, `DATABASE_URL`, `PORT`, the office key of your sheet and `ENGINE_TEST_CLOCK=on`. If the sheet is wrong it exits with code 2 and prints lines `{"load": "bad_name", "at": "/guards/0/require"}`. Names and types are checked only after the shape is right. After every change of the sheet empty the database, `DROP SCHEMA engine CASCADE` (exit 3 = other sheet, old data). In test mode send `X-Engine-Now: 2027-03-01T10:00:00Z` with each call to choose the time.

## 1. Order of work

1. **Sort the brief.** Give each sentence one line: thing, who, action, rule, money, list. What part 8 names goes to `gaps.md` now.
2. **Things** → `records`. One type for each noun with a life of its own. What only lives inside another (lines of a sale) is a `list` field. Amounts are whole cents. If the brief fixes names in the JSON, use them as field names.
3. **States** → `lifecycles`. The state field is declared there and *not* in `fields`.
4. **Who** → `actor`, then `visibility` for *every* type and role. Without an entry only `admin` sees it.
5. **Actions**: one for each verb that writes. Route, roles, target, input, `set`, `answer`. Then `moves` for those that change a state.
6. **Rules**, each in the first mechanism that fits: Unique key → Interval → Tally `limit` → Window → Lifecycle → Guard. A Guard is the last choice.
7. **Money** → `rates`, `calcs`, then a stored `derived` field that keeps the result; `balances` for prepaid, `receivables` for owed.
8. **Consequences** → `follow_ons`, `series`, `timed`.
9. **Lists and screens** → `views`.
10. **Codes** of the refusals (`code`, `errors`), and `repeat_keys` where the brief speaks of retries.
11. Try each rule at its edge: the last that passes and the first that does not.
12. **Last, the contract, line by line.** For every endpoint of the brief: make the call as the brief writes it and compare the raw answer with the brief, name by name, with the status. Not from memory, and not with a script that you wrote for your own order: it knows your names. One wrong name in the first call and the client can do nothing.

## 2. A complete order

First half: people, rooms, sessions.

```json
{
  "norm": "1.1", "name": "Darkroom club", "timezone": "Europe/Lisbon", "language": "pt",
  "errors": {"bad_input": {"status": 422, "code": "INVALID"}},
  "records": {
    "Member": {"fields": {
      "name": {"type": "text", "required": true, "clean": ["trim"], "length": {"min": 1, "max": 80}},
      "phone": {"type": "text", "clean": ["digits_only"]},
      "role": {"type": "choice", "options": ["member", "keeper"], "required": true, "default": "member"},
      "student": {"type": "bool", "required": true, "default": false}}},
    "Room": {"fields": {
      "name": {"type": "text", "required": true},
      "size": {"type": "choice", "options": ["small", "large"], "required": true},
      "places": {"type": "int", "required": true, "min": 1},
      "hour_cents": {"type": "money", "required": true, "min": 0}}},
    "Session": {"fields": {
      "member_id": {"type": "ref", "to": "Member", "required": true},
      "room_id": {"type": "ref", "to": "Room", "required": true},
      "starts": {"type": "time", "required": true},
      "ends": {"type": "time", "required": true},
      "people": {"type": "int", "required": true, "default": 1, "min": 1, "max": 8},
      "price_cents": {"type": "money", "required": true}}}
  },
  "actor": {"type": "Member", "role_field": "role", "admin_key": "CLUB_KEY"},
  "visibility": [
    {"type": "Member", "rows": [{"roles": ["member"], "where": "row.id = actor.id"}, {"roles": ["keeper"]}]},
    {"type": "Room", "rows": [{"roles": ["member", "keeper", "public"]}]},
    {"type": "Session", "rows": [{"roles": ["member"], "where": "row.member_id = actor.id"}, {"roles": ["keeper"]}]}
  ],
  "actions": {
    "add_member": {"route": "POST /members", "roles": ["admin"], "target": {"type": "Member", "mode": "create"},
      "input": {"name": {}, "phone": {}, "role": {}, "student": {}}},
    "add_room": {"route": "POST /rooms", "roles": ["admin"], "target": {"type": "Room", "mode": "create"},
      "input": {"name": {}, "size": {}, "places": {}, "hour_cents": {}}},
    "book": {"route": "POST /sessions", "roles": ["member"], "target": {"type": "Session", "mode": "create"},
      "input": {"room_id": {}, "starts": {}, "ends": {}, "people": {}},
      "set": {"member_id": "actor.id"},
      "answer": {"id": "id", "room": {"id": "room_id", "name": "room_id.name"}, "price": "price_cents", "status": "status"}},
    "cancel": {"route": "POST /sessions/{id}/cancel", "roles": ["member", "keeper"], "target": {"type": "Session", "mode": "change"}},
    "finish": {"route": "POST /sessions/{id}/finish", "roles": ["keeper"], "target": {"type": "Session", "mode": "change"}}
  },
  "lifecycles": [{"field": "Session.status", "states": ["booked", "done", "cancelled"], "initial": "booked", "code": "WRONG_STATE",
    "moves": [
      {"action": "cancel", "from": ["booked"], "to": "cancelled", "as_is": "rec.status = 'cancelled'"},
      {"action": "finish", "from": ["booked"], "to": "done"}]}],
  "windows": [{"actions": ["book"], "value": "input.starts", "from": "now", "error": "invalid", "code": "IN_THE_PAST"}],
  "intervals": [{"type": "Session", "resource": "room_id", "from": "starts", "to": "ends", "amount": "row.people", "capacity": "row.places",
    "counts_in": ["booked", "done"], "code": "ROOM_FULL"}],
  "calcs": [{"name": "price", "steps": [
    {"time": {"from": "new.starts", "to": "new.ends", "unit": "hour", "round": "up", "rate": "new.room_id.hour_cents"}},
    {"percent": "0 - 10", "when": "new.member_id.student"},
    {"round": "half_up"}]}],
  "derived": [{"field": "Session.price_cents", "value": "calc.price", "worked_out": {"on": [{"action": "book"}]}}],
  "views": {"sessions": {"route": "GET /sessions", "roles": ["member", "keeper"],
    "params": {"room": {"type": "ref", "to": "Room"}, "day": {"type": "day"}},
    "parts": {
      "items": {"list": {"over": "Session", "where": "row.room_id = input.room and day(row.starts) = input.day", "sort": ["starts asc"],
        "fields": {"id": "id", "who": "member_id.name", "starts": "starts", "status": "status"}}},
      "count": {"total": {"over": "Session", "where": "row.status = 'booked'", "fn": "count"}}}}}
}
```

Second half: a shop with stock, courses with places. `lines` copies the price of the day; the stock follows the state and the lines by itself (put in `states` every state in which the goods are away, also the last ones).

```json
{
  "records": {
    "Paper": {"fields": {
      "code": {"type": "text", "required": true, "clean": ["trim", "upper"]},
      "price_cents": {"type": "money", "required": true},
      "boxes": {"type": "int", "required": true, "min": 0}}},
    "Sale": {"fields": {
      "member_id": {"type": "ref", "to": "Member", "required": true},
      "lines": {"type": "list", "min_items": 1, "max_items": 20, "unique_by": "paper_id", "copy": {"price_cents": "paper_id.price_cents"}, "items": {
        "paper_id": {"type": "ref", "to": "Paper", "required": true},
        "quantity": {"type": "int", "required": true, "min": 1},
        "price_cents": {"type": "money"}}},
      "total_cents": {"type": "money"}}},
    "Course": {"fields": {
      "title": {"type": "text", "required": true},
      "starts": {"type": "time", "required": true},
      "places": {"type": "int", "required": true, "min": 1}}},
    "Enrolment": {"fields": {
      "course_id": {"type": "ref", "to": "Course", "required": true},
      "member_id": {"type": "ref", "to": "Member", "required": true}}}
  },
  "visibility": [
    {"type": "Paper", "rows": [{"roles": ["member", "keeper"]}]},
    {"type": "Sale", "rows": [{"roles": ["member"], "where": "row.member_id = actor.id"}, {"roles": ["keeper"]}]},
    {"type": "Course", "rows": [{"roles": ["member", "keeper"]}]},
    {"type": "Enrolment", "rows": [{"roles": ["member"], "where": "row.member_id = actor.id"}, {"roles": ["keeper"]}]}
  ],
  "actions": {
    "add_paper": {"route": "POST /papers", "roles": ["keeper"], "target": {"type": "Paper", "mode": "create"}, "input": {"code": {}, "price_cents": {}, "boxes": {}}},
    "receive": {"route": "POST /papers/{id}/deliveries", "roles": ["keeper"], "target": {"type": "Paper", "mode": "change"},
      "input": {"quantity": {"type": "int", "required": true, "min": 1}}},
    "sell": {"route": "POST /sales", "roles": ["keeper"], "target": {"type": "Sale", "mode": "create"}, "input": {"member_id": {}, "lines": {}}},
    "edit_sale": {"route": "PATCH /sales/{id}", "roles": ["keeper"], "target": {"type": "Sale", "mode": "change"}, "input": {"lines": {}}},
    "return_sale": {"route": "POST /sales/{id}/return", "roles": ["keeper"], "target": {"type": "Sale", "mode": "change"}},
    "add_course": {"route": "POST /courses", "roles": ["keeper"], "target": {"type": "Course", "mode": "create"},
      "input": {"title": {}, "starts": {}, "places": {}, "weeks": {"type": "int", "required": true, "min": 1, "max": 20}}},
    "call_off": {"route": "POST /courses/{id}/call-off", "roles": ["keeper"], "target": {"type": "Course", "mode": "change"}},
    "enrol": {"route": "POST /courses/{course_id}/enrolments", "roles": ["member"], "target": {"type": "Enrolment", "mode": "create"},
      "input": {"course_id": {}}, "set": {"member_id": "actor.id"}},
    "leave": {"route": "POST /enrolments/{id}/leave", "roles": ["member"], "target": {"type": "Enrolment", "mode": "change"}}
  },
  "lifecycles": [
    {"field": "Sale.status", "states": ["sold", "returned"], "initial": "sold", "moves": [
      {"action": "edit_sale", "from": ["sold"], "to": "sold"}, {"action": "return_sale", "from": ["sold"], "to": "returned"}]},
    {"field": "Course.status", "states": ["open", "called_off"], "initial": "open", "moves": [{"action": "call_off", "from": ["open"], "to": "called_off"}]},
    {"field": "Enrolment.status", "states": ["in", "out"], "initial": "in", "moves": [{"action": "leave", "from": ["in"], "to": "out"}]}],
  "uniques": [
    {"type": "Paper", "fields": ["code"]},
    {"type": "Enrolment", "fields": ["course_id", "member_id"], "while": "row.status = 'in'", "code": "ALREADY_IN"}],
  "tallies": [{"name": "enrolled", "over": "Enrolment", "where": "row.course_id = new.course_id and row.status = 'in'", "fn": "count",
    "limit": {"max": "new.course_id.places", "actions": ["enrol"], "code": "COURSE_FULL"}}],
  "stocks": [{"level": "Paper.boxes", "code": "SOLD_OUT",
    "claims": [{"type": "Sale", "states": ["sold"], "items": "rec.lines", "quantity": "item.quantity"}],
    "add": [{"action": "receive", "item": "rec.id", "quantity": "input.quantity"}]}],
  "calcs": [{"name": "sale_total", "steps": [
    {"lines": {"items": "new.lines", "quantity": "item.quantity", "unit_price": ["item.price_cents"]}}, {"round": "half_up"}]}],
  "derived": [{"field": "Sale.total_cents", "value": "calc.sale_total", "worked_out": {"on": [{"action": "sell"}, {"action": "edit_sale"}]}}]
}
```

## 3. What the client says → the piece

Each piece is added to the order above: objects join key by key, entries go into their array (a `visibility` entry takes the place of the one of its type). A new type also needs its `visibility`. A `calc` or `rate` alone needs a Derived field that stores it, as `price_cents` in part 2.

| The client says | Piece | § |
| --- | --- | --- |
| At most 3 for each person in a day (for the whole house: leave out the person) | `{"tallies": [{"name": "that_day", "over": "Session", "where": "row.member_id = new.member_id and day(row.starts) = day(new.starts) and row.status != 'cancelled'", "fn": "count", "limit": {"max": "3", "actions": ["book"], "code": "THREE_A_DAY"}}]}` | 9.11 |
| Remember when it happened | `{"records": {"Session": {"fields": {"finished_at": {"type": "time"}}}}, "derived": [{"field": "Session.finished_at", "value": "now", "worked_out": {"on": [{"action": "finish"}]}}]}` | 9.20 |
| 2.00 for each day late | `{"records": {"Session": {"fields": {"late_cents": {"type": "money"}}}}, "calcs": [{"name": "late", "steps": [{"time": {"from": "day(rec.ends)", "to": "today", "unit": "day", "round": "up", "rate": "200"}}, {"round": "half_up"}]}], "derived": [{"field": "Session.late_cents", "value": "calc.late", "worked_out": {"on": [{"action": "finish"}]}}]}` | 9.17 |
| Only the person in charge may do it; the person named must have a role | `{"guards": [{"actions": ["finish"], "require": "rec.member_id = actor.id or actor.role = 'keeper'", "error": "forbidden", "code": "NOT_YOURS"}, {"actions": ["sell"], "require": "input.member_id.role = 'member'", "error": "invalid", "code": "NOT_A_MEMBER"}]}` | 9.7 |
| Only one open at a time | `{"uniques": [{"type": "Session", "fields": ["member_id"], "while": "row.status = 'booked'"}]}` | 9.10 |
| The room for one group only, and 15 minutes to clean after each | `{"intervals": [{"type": "Session", "resource": "room_id", "from": "starts", "to": "ends", "after": "15min", "counts_in": ["booked", "done"]}]}` | 9.12 |
| Nobody can be in two places at once | `{"intervals": [{"type": "Session", "resource": "member_id", "from": "starts", "to": "ends", "counts_in": ["booked", "done"], "code": "YOU_ARE_BUSY"}]}` | 9.12 |
| Cancel until 24 hours before, not later | `{"windows": [{"actions": ["cancel"], "value": "now", "to": "rec.starts - 24h", "code": "TOO_LATE"}]}` | 9.8 |
| Cancelling is free until 24 hours before, then it costs half | `{"records": {"Session": {"fields": {"fee_cents": {"type": "money"}}}}, "calcs": [{"name": "late_fee", "steps": [{"start": "rec.price_cents"}, {"times": "1/2"}, {"at_most": "0", "when": "now <= rec.starts - 24h"}, {"round": "half_up"}]}], "derived": [{"field": "Session.fee_cents", "value": "calc.late_fee", "worked_out": {"on": [{"action": "cancel"}]}}]}` | 9.17 |
| Book from 2 to 60 days ahead, on the half hour | `{"windows": [{"actions": ["book"], "value": "input.starts", "from": "now + 2d", "to": "now + 60d", "step": "30min"}]}` | 9.8 |
| Inside opening hours; closed days and special hours are typed by the office | `{"records": {"SpecialDay": {"fields": {"day": {"type": "day", "required": true}, "open": {"type": "time"}, "close": {"type": "time"}}}}, "actions": {"add_special_day": {"route": "POST /special-days", "roles": ["admin"], "target": {"type": "SpecialDay", "mode": "create"}, "input": {"day": {}, "open": {}, "close": {}}}}, "calendars": {"doors": {"week": {"mon-fri": ["10:00-13:00", "15:00-22:00"], "sat": ["10:00-18:00"]}, "exceptions": {"type": "SpecialDay", "day": "day", "open": "open", "close": "close"}}}, "windows": [{"actions": ["book"], "value": "input.starts", "calendar": "doors", "whole_until": "input.ends", "code": "CLOSED"}]}` | 9.9 |
| Half price from the third in the month | `{"tallies": [{"name": "before_this", "over": "Session", "where": "row.member_id = new.member_id and month(row.starts) = month(new.starts) and row.status != 'cancelled'", "fn": "count"}], "calcs": [{"name": "loyal_price", "steps": [{"start": "new.room_id.hour_cents"}, {"times": "1/2", "when": "tally.before_this >= 2"}, {"round": "half_up"}]}]}` | 9.17 |
| 20% more at the weekend, never under 5.00 | `{"calcs": [{"name": "weekend", "steps": [{"start": "new.room_id.hour_cents"}, {"percent": "20", "when": "weekday(new.starts) in ('sat', 'sun')"}, {"at_least": "500"}, {"round": "half_up"}]}]}` | 9.17 |
| A price for each size | `{"rates": {"by_size": {"gives": "money", "keys": [{"read": "new.room_id.size"}], "rows": [{"keys": ["small"], "value": 900}, {"keys": ["large"], "value": 1500}]}}}` | 9.18 |
| The first 10 at 0.50, the rest at 0.40 | `{"rates": {"prints": {"gives": "money", "mode": "graduated", "keys": [{"read": "input.prints", "match": "band"}], "rows": [{"keys": [{"from": 0, "to": 10}], "value": 50}, {"keys": [{"from": 10}], "value": 40}]}}}` | 9.18 |
| The office changes prices from a date on | `{"records": {"Price": {"fields": {"size": {"type": "choice", "options": ["small", "large"], "required": true}, "cents": {"type": "money", "required": true}, "since": {"type": "day", "required": true}}}}, "actions": {"add_price": {"route": "POST /prices", "roles": ["admin"], "target": {"type": "Price", "mode": "create"}, "input": {"size": {}, "cents": {}, "since": {}}}}, "rates": {"listed": {"gives": "money", "keys": [{"read": "new.room_id.size"}], "rows": {"type": "Price", "keys": ["size"], "value": "cents", "valid_from": "since"}}}}` | 9.18 |
| A card with 10 visits; each booking takes one, cancelling gives it back | `{"actions": {"buy_card": {"route": "POST /members/{id}/cards", "roles": ["keeper"], "target": {"type": "Member", "mode": "change"}}}, "balances": [{"name": "visits", "of": "Member", "unit": "count", "entries": [{"on": {"action": "buy_card"}, "holder": "rec.id", "amount": "10"}, {"on": {"action": "book"}, "holder": "new.member_id", "amount": "0 - 1", "floor": 0, "code": "CARD_EMPTY"}, {"on": {"move": "Session.status", "to": ["cancelled"]}, "holder": "new.member_id", "amount": "1"}]}]}` | 9.15 |
| A yearly fee in 12 months; payments cover the oldest first; who owes cannot book | `{"records": {"Payment": {"fields": {"member_id": {"type": "ref", "to": "Member", "required": true}, "cents": {"type": "money", "required": true, "min": 1}}}}, "actions": {"join": {"route": "POST /members/{id}/year", "roles": ["admin"], "target": {"type": "Member", "mode": "change"}, "input": {"fee_cents": {"type": "money", "required": true, "min": 0}}}, "pay": {"route": "POST /payments", "roles": ["admin"], "target": {"type": "Payment", "mode": "create"}, "input": {"member_id": {}, "cents": {}}}}, "receivables": [{"name": "dues", "of": "Member", "apply": "oldest_first", "excess": "credit", "payments": {"on": "pay", "debtor": "new.member_id", "amount": "new.cents", "date": "today"}}], "calcs": [{"name": "year_fee", "steps": [{"start": "input.fee_cents"}, {"round": "half_up"}]}], "series": [{"on": "join", "every": {"unit": "month"}, "first": "start_of('month', today)", "count": "12", "creates": {"charge": "dues", "debtor": "rec.id"}, "amount": {"split": "year_fee"}}], "guards": [{"actions": ["book"], "require": "account.dues(actor.id).owed = 0", "code": "YOU_OWE"}]}` | 9.16, 9.19 |
| Every week at the same hour, for some weeks | `{"records": {"Lesson": {"fields": {"course_id": {"type": "ref", "to": "Course", "required": true}, "starts": {"type": "time", "required": true}}}}, "series": [{"on": "add_course", "every": {"unit": "week"}, "first": "day(input.starts)", "count": "input.weeks", "creates": {"type": "Lesson", "fields": {"course_id": "new.id", "starts": "input.starts + days(elapsed(day(input.starts), period, 'day', 'down'))"}}}]}` | 9.19 |
| If nobody confirms in 30 minutes it is freed | `{"records": {"Hold": {"fields": {"room_id": {"type": "ref", "to": "Room", "required": true}}}}, "actions": {"hold": {"route": "POST /holds", "roles": ["member"], "target": {"type": "Hold", "mode": "create"}, "input": {"room_id": {}}}, "confirm": {"route": "POST /holds/{id}/confirm", "roles": ["keeper"], "target": {"type": "Hold", "mode": "change"}}}, "lifecycles": [{"field": "Hold.status", "states": ["waiting", "confirmed", "lapsed"], "initial": "waiting", "moves": [{"action": "confirm", "from": ["waiting"], "to": "confirmed"}], "timed": [{"from": ["waiting"], "at": "row.created + 30min", "to": "lapsed"}]}]}` | 9.6 |
| If the course is called off, everybody is out | `{"follow_ons": [{"after": {"action": "call_off"}, "each": {"type": "Enrolment", "where": "row.course_id = rec.id and row.status = 'in'"}, "do": [{"move": {"to": "out"}}]}]}` | 9.21 |
| Pressing the button twice must not book twice | `{"repeat_keys": [{"actions": ["book"], "header": "Idempotency-Key", "required": true}]}` | 9.5 |
| Only for adults | `{"records": {"Member": {"fields": {"birthday": {"type": "day"}}}}, "guards": [{"actions": ["enrol"], "require": "elapsed(actor.id.birthday, today, 'year', 'down') >= 18", "error": "forbidden", "code": "ADULTS_ONLY"}]}` | 9.7 |
| Members see the names of all, but not their phones | `{"visibility": [{"type": "Member", "rows": [{"roles": ["member", "keeper"]}], "hide": [{"fields": ["phone"], "roles": ["member"], "when": "row.id != actor.id"}]}]}` | 9.3 |
| A code to pick it up; three wrong ones lock it for 30 minutes | `{"records": {"Sale": {"fields": {"pin": {"type": "text"}}}}, "actions": {"collect": {"route": "POST /sales/{id}/collect", "roles": ["keeper"], "target": {"type": "Sale", "mode": "change"}, "input": {"pin": {"type": "text", "required": true}}}}, "codes": [{"field": "Sale.pin", "make_on": ["sell"], "length": 6, "alphabet": "digits", "check": {"action": "collect", "input": "pin"}, "max_wrong": 3, "lock": "30min"}]}` | 9.22 |
| When it is full, a waiting list | `{"waitings": [{"name": "queue", "for": "enrol", "group": "input.course_id", "give": "at_once"}]}` | 9.24 |
| Give them any free locker, the lowest number | `{"records": {"Locker": {"fields": {"number": {"type": "int", "required": true}}}, "Session": {"fields": {"locker_id": {"type": "ref", "to": "Locker"}}}}, "assigns": [{"type": "Session", "into": "locker_id", "pool": {"type": "Locker"}, "order": ["number"], "keep": {"states": ["booked"], "from": "starts", "to": "ends"}, "actions": ["book"], "none_free": "leave_null"}]}` | 9.13 |
| Receipts numbered without gaps, each year from 1 | `{"records": {"Sale": {"fields": {"year": {"type": "int"}, "receipt": {"type": "int", "number": {"per": ["year"], "start": 1}}}}}, "derived": [{"field": "Sale.year", "value": "year(today)", "worked_out": {"on": [{"action": "sell"}]}}]}` | 9.1 |
| Show how many places are left | `{"records": {"Course": {"fields": {"left": {"type": "int"}}}}, "tallies": [{"name": "in_course", "over": "Enrolment", "where": "row.course_id = outer.id and row.status = 'in'", "fn": "count"}], "derived": [{"field": "Course.left", "value": "row.places - tally.in_course", "worked_out": "live"}]}`; a balance too: `balance.visits(row.id)` | 9.20 |
| They type the code of the paper, not our id | `{"actions": {"reprice": {"route": "PATCH /papers/{code}", "roles": ["keeper"], "target": {"type": "Paper", "mode": "change", "find": {"code": "input.code"}}, "input": {"code": {}, "price_cents": {}}}}}` and in a body `{"records": {"Wish": {"fields": {"paper_id": {"type": "ref", "to": "Paper", "required": true}}}}, "actions": {"wish": {"route": "POST /wishes", "roles": ["member"], "target": {"type": "Wish", "mode": "create"}, "input": {"paper": {"type": "ref", "to": "Paper", "by": "code", "required": true}}, "set": {"paper_id": "input.paper"}}}}` | 9.4 |
| How much was sold on a day | `{"views": {"takings": {"route": "GET /takings", "roles": ["keeper"], "params": {"day": {"type": "day", "required": true}}, "parts": {"cents": {"total": {"over": "Sale", "where": "day(row.created) = input.day and row.status = 'sold'", "fn": "sum", "field": "total_cents"}}}}}}` | 9.23 |
| Work and material on one bill | `{"records": {"Sale": {"fields": {"help_minutes": {"type": "int", "min": 0}, "bill_cents": {"type": "money"}}}}, "actions": {"sell": {"input": {"help_minutes": {}}}}, "calcs": [{"name": "bill", "steps": [{"lines": {"items": "new.lines", "quantity": "item.quantity", "unit_price": ["item.price_cents"]}}, {"time": {"length": "coalesce(new.help_minutes, 0)", "unit": "hour", "round": "up", "rate": "1200"}}, {"round": "half_up"}]}], "derived": [{"field": "Sale.bill_cents", "value": "calc.bill", "worked_out": {"on": [{"action": "sell"}]}}]}` | 9.17 |
| A course on one screen, with who is in it | `{"views": {"course": {"route": "GET /courses/{id}", "params": {"id": {"type": "ref", "to": "Course", "required": true}}, "part": {"one": {"type": "Course", "find": {"id": "input.id"}, "fields": {"title": "title", "people": {"$records": {"over": "Enrolment", "by": "course_id", "where": "row.status = 'in'"}, "$fields": "member_id.name"}}}}}}}` | 9.23 |
| Staff type in later what happened, with its time | `{"actions": {"finish": {"input": {"at": {"type": "time", "required": true}}, "clock": {"input": "at", "in_order": true}}}}` (`now` is then that time) | 9.4 |
| Tags in the order they were sent, none twice | `{"records": {"Course": {"fields": {"tags": {"type": "list", "items": {"word": {"type": "text", "required": true}}}}}}, "actions": {"tag": {"route": "PUT /courses/{id}/tags", "roles": ["keeper"], "target": {"type": "Course", "mode": "change"}, "input": {"tags": {"type": "list", "of": {"type": "text", "clean": ["trim"]}, "repeats": "refuse", "as_items": {"list": "tags", "field": "word"}}}, "answer": {"tags": {"$list": "tags", "$fields": "word"}}}}}` | 9.4 |

## 4. The keys

`*` is compulsory. Where `roles` and `when` are listed, they limit the entry to some callers or cases. REFUSAL = `status` `code` `message`.

| Part | Keys |
| --- | --- |
| action | `route*` `roles` `target*` (`type*` `mode*` `find`) `reach` `input` `unknown` `set` `make_items` `clock` `status` `answer` `errors` |
| actor | `type*` `role` or `role_field` `admin_key*` `header` `prefix` `blocked_when` |
| visibility | `type*` `rows` (`roles*` `where`) `hide` (`fields*` `roles` `when`) |
| repeat_keys | `actions*` `header` `required` `scope` `on_difference` `keep` |
| lifecycles | `field*` `states*` `initial*` `moves` (`action*` `from*` `to*` `roles` `when` `max_times` `as_is`) `timed` (`from*` `at*` `to*`) REFUSAL |
| guards | `actions*` `require*` `error` `roles` `when` REFUSAL |
| windows | `actions*` `value*` `from` `to` `from_included` `to_included` `calendar` `whole_until` `step` `roles` `when` `error` REFUSAL |
| calendars | `week*` `exceptions` (`type*` `day*` `open*` `close*` `of`) `per` |
| uniques | `type*` `fields*` `while` REFUSAL |
| tallies | `name*` `over*` `where` `fn*` `field` `order` `limit` (`max` or `min` `actions*` `roles` `when` `error` REFUSAL) |
| intervals | `type*` `resource*` `from*` `to*` `amount` `capacity` `before` `after` `counts_in` `state_field` REFUSAL |
| assigns | `type*` `into*` `pool*` (`type*` `where`) `order` `keep*` (`states*` `from` `to`) `state_field` `actions*` `none_free*` `roles` `when` REFUSAL |
| stocks | `level*` `claims` (`type*` `states*` `state_field` `items*` `item` `quantity` `when`) `add` (`action*` `item*` `quantity*` `can_reduce` `roles` `when`) REFUSAL |
| balances | `name*` `of*` `unit*` `opening` `expires` `entries` (`on*` `holder*` `amount*` `floor` `roles` `when` REFUSAL) |
| receivables | `name*` `of*` `kinds` `charges` (`on*` `debtor*` `amount*` `due*` `kind` `lines` `roles` `when`) `payments` (`on*` `debtor` `amount*` `date*` `charge` `counts_while` REFUSAL) `apply*` `order` `excess` |
| calcs | `name*` `steps*` |
| rates | `gives*` `keys*` (`read*` `match`) `rows*` `mode` `missing` REFUSAL |
| series | `on*` `for_each` (`type*` `where`) `every*` (`unit*` `n` `weekdays`) `first*` `count` or `until` `calendar` `creates*` `amount` `leftover_to` `past` `on_conflict` `roles` `when` REFUSAL |
| derived | `field*` `value*` `worked_out*` `roles` `when` |
| follow_ons | `after*` `when` `roles` `each` (`type*` `where*`) `do*` |
| codes | `field*` `make_on*` `length*` `alphabet*` `valid_while` `check*` (`action*` `input*`) `max_wrong*` `in_a_row` `lock*` `lock_clock` REFUSAL |
| views | `route*` `roles` `params` `unknown` `part` or `parts` `errors` |
| waitings | `name*` `for*` `group*` `order` `max_length` `give*` `if_refused` `status` `answer` |

**Fields** (§3.1, §9.1). `type`: `int` `money` `decimal` `bool` `text` `choice` `choices` `day` `time` `month` `duration` `ref` `list`. With `required`, `default`; `min`, `max` for numbers, days, durations; `length`, `clean` for text (`trim` `upper` `lower` `no_spaces` `digits_only`); `options`; `to`; `number`. An empty text passes `required`: write `"length": {"min": 1}`. Lists: `items` (plain) or `items_type` + `parent` (records with an id, created only with the parent), `min_items`, `max_items`, `unique_by`, `total`, `at_least`, `copy`, `position`.

**Input.** `{}` takes over the field of the target type with the same name. An input with the name of a field is copied into it; any other name needs `set`. `{id}` in the path needs no declaration with mode `change`; in a View declare it.

**Modes.** `create`; `change` (only what was sent); `replace` and `upsert` (found by a Unique key, created if missing).

**Trigger** (`on`, `after`): `{"action": "book"}`, `{"move": "Session.status", "from": ["none"], "to": ["booked"]}` (whoever moves it; `none` = creation; without `from` or `to`: any), `{"timed": "Session.status"}` (only if the clock moves it).

**Follow-on `do`**: `move`, `set`, `add_items` (need `each`); `create` (`type`, `fields`, `make_items`), `entry` (`balance`, `holder`, `amount`, `floor`), `charge`.

**View parts**: `one` (`type` `find` `fields`), `list` (`over` `where` `latest_per` `sort` `fields` `page`), `total` (`over` `where` `fn` `field`). `part` is the whole body, `parts` an object of them.

**Calc steps**: `start` `add` `percent` `at_least` `at_most` (expressions), `times`, `lines` (`items` `quantity` `unit_price`), `time` (`from` `to` or `length` in minutes, `unit` `round` `rate`), `each_day` (`from` `to` `rate`), `round`; each takes `when`, except the last, which must be `round`.

**Fixed words** (default first). `error`: `conflict` `invalid` `forbidden` `not_found`. `fn`: `count` `count_distinct` `sum` `min` `max`, in a Tally also `first` `last` (a record: `tally.t.starts`). `round`: `half_up` `half_even` `up` `down`. Rate `missing`: `refuse` or `{"value": 0}`. `give`: `at_once` or `{"offer": "2h"}`. `none_free` (no default): `refuse` `leave_null`. `excess`: `refuse` `credit`. Series `on_conflict`: `refuse_all` `skip`.

**Shape** (`answer`, `fields`): a path `"room_id.name"`, an object of shapes, `{"$list": "lines", "$fields": "quantity"}`. As the value of a key: `{"$of": "room_id", "$fields": {"name": "name"}}` (null as a whole if there is none), `{"$when": "row.status = 'done'", "$fields": {"ended": "ends"}}` (null if not true), `{"$records": {"over": "Session", "by": "room_id", "where": "row.status = 'booked'", "sort": ["starts"], "max": 50}, "$fields": {"starts": "starts"}}`. A list in a View can have `page`: `{"size": 50}`, asked with `?page=2`.

## 5. Expressions

Operators: `= != < <= > >=`, `x in ('a','b')`, `is null`, `is not null`, `and or not`, `+ - *`, `/` by a number. At most 12 in one expression and 2 `if` inside one another. Literals: `'text'` `12` `0.5` `true` `null` `30min` `48h` `14d` `2w` `1mo` `1y`.

Functions: `if(c,a,b)` `coalesce(a,b)` `min` `max` · `day(t)` `month(t)` `year(t)` `weekday(t)` (`'mon'`…`'sun'`) `start_of('week'|'month'|'year', t)` · `minutes(n)` `hours(n)` `days(n)` `months(n)` · `elapsed(a, b, 'minute'|'hour'|'day'|'week'|'month'|'year', 'up'|'down')` · `next_open(cal, t)` `open_days(cal, a, b)` · for `choices` `has_any(s,t)` `has_all(s,t)` `size(s)` · for a list of values `count(input.l)` `count_distinct(input.l)` `has(input.l, x)` · in `lines` of a calc `prior(rec.lines, item.paper_id).quantity`.

`now`, `today`, `actor.id`, `actor.role` work nearly everywhere, and `actor.id.student` reads the caller's record. A path follows up to 3 references. **N** = `calc.C` `rate.R` `tally.T` `balance.B(x)` `account.A(x).owed` (also `total_open`, `credit`, `open_due_count`).

| Where | You can read | Not |
| --- | --- | --- |
| action `set` | `input` `rec` N | `new`: use a stored Derived field |
| Window, move `when`, `as_is` | `input` `rec` N | `new` |
| Guard, Tally `limit` | `input` `rec` `new` N | |
| stored Derived, Balance, Receivable, Stock `add`, on an action | `input` `rec` `new` N | |
| the same on a move | `rec` `new` N | `input` |
| live Derived | `row` N | `input` `rec` `new` |
| Visibility, View `where` | `row`, `tally` `balance` `account`; View also `input` | `calc` `rate` |
| Tally `where` | `row` + the names of the place that uses it; `outer` = the `row` of that place | `tally` `calc` `rate` |
| Unique `while`, Interval `amount` and `capacity` | own stored fields of `row` | references, `now` |
| `timed.at` | `row` | `now` |
| Stock claims | `rec` `item` | `now` `actor` |
| Follow-on `each.where`, `do` | `rec` `new` (who started it), `row` (the one reached), `input` after an action | |
| Series | `input` `rec` `new` N, `row` (subject), `period` in `creates` | |

A Calc, Rate or Tally has the names of the place that uses it. If two actions use it, both need the inputs that it reads: write it with `new.` instead.

## 6. What you get without asking

- Status 201 for `create`, 200 for the others; Views 200; a place in a waiting list 202.
- Answer of an action: `id`, all fields, the states; not `created`. When it creates an actor, also `key`, once. **If the brief calls it something else, write the whole `answer`:** `{"id": "id", "name": "name", "api_key": "key"}`.
- Refusal: `{"error": "ROOM_FULL", "message": "ROOM_FULL"}`; change it with `error_body`: `{"error": {"code": "$code", "message": "$message"}}`. Without `code`, the code is the name of the reason.
- `code` in the entry is for its main reason; for the others use `errors` of the action or of the sheet: `bad_input` 400, `no_key` and `bad_key` 401, `forbidden_role` 403, `not_found` and `unknown_ref` 404, `bad_state` 409. All of them: §7.
- The first check that fails answers: key, role, body (JSON), repeat key, input, 404, `as_is`, state, windows, code, guards, writes (interval, unit, stock, balance), Unique and limits.
- Times come out in UTC: `2027-03-01T10:00:00Z`; days `2027-03-01`; no value is `null`, never left out.
- The key comes in `Authorization: Bearer …`. `roles` missing = everybody with a key. Callers without a key need `"public"` written in `roles`. A sheet without `actor`: everybody may do everything.
- `floor` of a Balance is 0; `null` is no limit. A filter of a View whose parameter is not sent is passed over.

## 7. Traps

1. **`if` between two words is text and does not fit a `choice`** (`bad_type`): `if(c, 'low', 'high')` cannot be stored there. Give the field a `default` and write a Derived entry with `when` for the other word.
2. **Before and after the write.** In Guards, calcs and Derived fields a Tally does not count the record being created: "from the third" is `>= 2`. In `limit` it does: "at most 3" is `max: 3`. A record that is being changed has its old values in the first, the new ones in `limit`.
3. **Naming a record needs to see it.** A member who sends `room_id` gets 404 if Visibility does not give members that Room.
4. **`rec` and `new` in a Follow-on** are the record that started it; the one you change is `row`. But a Balance or Receivable entry tied to a *move* reads the record that moved, whoever moved it.
5. **Tie money to the move, not to the action**, if there are several ways to get there: a cancellation by Follow-on or by the clock does not run the action `cancel`.
6. **An action that is in no `moves` is allowed in every state.** To limit it, give it a move to the same state, as `edit_sale`. An action with mode `create` is never in `moves`.
7. **`admin` has no record**: `actor.id` is `null`, and `"member_id": "actor.id"` fails with 409. Give the office an action with `member_id` in the input.
8. **`null` never equals anything**, and `null > 3` is false. A Guard whose value is `null` refuses; a Window whose `value` or limit is `null` lets pass. Arithmetic with `null` is `null`: use `coalesce(x, 0)`.
9. **No negative numbers**: `0 - 5`.
10. **`/` gives a decimal**, which does not fit `int` or `money`. Use a Calculation with `round`.
11. **Ends are not included**: a booking to 12:00 and one from 12:00 fit; one that ends at closing time is fine. `to` of a Window is included.
12. **Repeated values** in a list of plain values: `repeats` must be `keep` or `refuse`. If the client says "ignore repeated ones", that cannot be done: gaps.md. For lines, `unique_by`.
13. **Fields that only the engine writes**: states, Derived, `number`, codes, `copy`, `position`, and the Stock level after creation (use `add`). In `set`: `not_writable`.
14. **A required field needs a source** in each action that creates the record: required input, `default`, `set`, or a Derived field on that action.
15. **`by` and `find`** need a Unique key without `while` on exactly those fields; `find` can also be by `id`.
16. **`or` in the filter of a View** makes one piece of it all: a parameter not sent passes over everything. Put the `or` in brackets.
17. **A live field changes with its source.** What was agreed (price, percentage) goes in a stored one.
18. **One entry for each type** in `visibility`, one Lifecycle for each state field, one action in one Repeat key.
19. **A type with `timed`** cannot be the target of an action with `clock.input`.
20. **`change` does not require anything** by `{}`: write `{"required": true}` if the field must be sent.
21. **`lock_clock`: leave it out.** With `call`, whoever sends the time ends the lock and guesses on. The engine takes it only in actions of the office alone (`"roles": ["admin"]`).
22. **An action makes one record.** Others come from a Follow-on `create`, a Series or a list.

## 8. What cannot be done → gaps.md

Write the sentence of the brief, why, and what you did instead.

- Anything outside: mail, WhatsApp, webhooks, card payments, files, PDFs, calls to other systems. Passwords and sessions (there are keys).
- Search inside text, patterns (tax numbers, mails), joining or cutting text.
- Choosing the best: routes, shifts, joining tables, the best discount among several mixes.
- Loops, comparing records in pairs.
- Division by a field, averages, a constant word in an answer, answers with 204.
- Nested objects in the input; tables by group (sales for each month in one View). For that, a record for each group.
- Deleting. Use a state.
- An instant from a day and an hour: ask for a `time`. Series can move a given one (part 3).
- Weekly hours for each room or person as data; only exceptions.
- Leaving a waiting list, or seeing one's place. A new key for somebody who lost it. A link that cannot be guessed, for people without a key.
- Taking an item out of a list with `items_type`; splitting one amount among people (give shares with a Calc).
- Doing something at a time when it writes no state, such as reminders.
