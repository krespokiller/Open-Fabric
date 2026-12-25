package plan

import (
	"encoding/json"
	"maps"
	"math/rand/v2"
	"runtime/debug"
	"slices"
	"strconv"
	"strings"
	"testing"

	"engine/internal/sheet"
)

// base uses most mechanisms. Each case below changes one place in it.
const base = `{
 "norm": 1, "name": "test", "timezone": "Europe/Madrid",
 "records": {
  "Person": {"fields": {"name": {"type": "text", "required": true, "length": {"min": 1}}, "role": {"type": "choice", "options": ["guest", "clerk"], "required": true},
    "score": {"type": "decimal"}, "since": {"type": "day"}, "points": {"type": "int"}}},
  "Room": {"fields": {"name": {"type": "text", "required": true}, "beds": {"type": "int", "required": true, "default": 1}, "left": {"type": "int", "required": true, "default": 5}, "rank": {"type": "choice", "options": ["low", "high"]}}},
  "Stay": {"fields": {"guest": {"type": "ref", "to": "Person", "required": true}, "room": {"type": "ref", "to": "Room"}, "unit": {"type": "ref", "to": "Room"}, "from": {"type": "day", "required": true}, "to": {"type": "day"},
    "cost": {"type": "money"}, "n": {"type": "int", "number": {"per": ["guest"]}}, "code": {"type": "text"}, "nights": {"type": "int"}, "double": {"type": "int"},
    "extras": {"type": "list", "items": {"room": {"type": "ref", "to": "Room", "required": true}, "qty": {"type": "int", "required": true}, "name": {"type": "text"}}, "copy": {"name": "room.name"}, "total": {"field": "qty", "max": 10}}}},
  "Closed": {"fields": {"room": {"type": "ref", "to": "Room", "required": true}, "day": {"type": "day", "required": true}, "open": {"type": "time"}, "close": {"type": "time"}}},
  "Bill": {"fields": {"title": {"type": "text"}, "lines": {"type": "list", "items_type": "Line", "parent": "bill"}}},
  "Line": {"fields": {"bill": {"type": "ref", "to": "Bill", "required": true}, "cents": {"type": "money", "required": true}}},
  "Pay": {"fields": {"who": {"type": "ref", "to": "Person", "required": true}, "cents": {"type": "money", "required": true}, "on": {"type": "day", "required": true}}}
 },
 "actor": {"type": "Person", "role_field": "role", "admin_key": "ADMIN_KEY"},
 "visibility": [{"type": "Stay", "rows": [{"roles": ["guest"], "where": "row.guest = actor.id"}], "hide": [{"fields": ["code"], "roles": ["clerk"]}]}],
 "actions": {
  "join": {"route": "POST /people", "roles": ["admin"], "target": {"type": "Person", "mode": "create"}, "input": {"name": {}, "role": {}}},
  "add_room": {"route": "POST /rooms", "roles": ["admin"], "target": {"type": "Room", "mode": "create"}, "input": {"name": {}, "beds": {}}},
  "put_room": {"route": "PUT /rooms/{name}", "roles": ["admin"], "target": {"type": "Room", "mode": "upsert", "find": {"name": "input.name"}}, "input": {"name": {}, "rank": {}}},
  "book": {"route": "POST /stays", "target": {"type": "Stay", "mode": "create"}, "input": {"room": {}, "from": {}, "to": {}, "extras": {}}, "set": {"guest": "actor.id", "cost": "calc.price"}},
  "leave": {"route": "POST /stays/{id}/leave", "target": {"type": "Stay", "mode": "change"}, "input": {"code": {"type": "text"}}},
  "bill": {"route": "POST /bills", "target": {"type": "Bill", "mode": "create"}, "input": {"title": {}, "lines": {}}},
  "pay": {"route": "POST /pays", "target": {"type": "Pay", "mode": "create"}, "input": {"who": {}, "cents": {}, "on": {}}}
 },
 "repeat_keys": [{"actions": ["book"]}],
 "lifecycles": [{"field": "Stay.status", "states": ["asked", "in", "gone"], "initial": "in", "moves": [{"action": "leave", "from": ["in"], "to": "gone"}], "timed": [{"from": ["asked"], "at": "row.created + 1d", "to": "gone"}]}],
 "guards": [{"actions": ["leave"], "require": "rec.guest = actor.id", "error": "forbidden"}],
 "windows": [{"actions": ["book"], "value": "input.from", "from": "today", "to": "today + 90d", "calendar": "days(input.room)"}],
 "calendars": {"days": {"per": "Room", "week": {"mon-fri": ["09:00-13:00"], "sat-sun": ["10:00-02:00"]}, "exceptions": {"type": "Closed", "day": "day", "open": "open", "close": "close", "of": "room"}}, "plain": {"week": {"mon": ["00:00-24:00"]}}},
 "uniques": [{"type": "Room", "fields": ["name"]}, {"type": "Stay", "fields": ["guest", "from"], "while": "row.status = 'in'"}],
 "tallies": [{"name": "stays", "over": "Stay", "where": "row.guest = actor.id", "fn": "count", "limit": {"max": "5", "actions": ["book"]}}, {"name": "beds", "over": "Room", "fn": "sum", "field": "beds"}],
 "intervals": [{"type": "Stay", "resource": "room", "from": "from", "to": "to", "capacity": "row.beds", "counts_in": ["in"]}],
 "assigns": [{"type": "Stay", "into": "unit", "pool": {"type": "Room"}, "order": ["name"], "keep": {"states": ["in"], "from": "from", "to": "to"}, "actions": ["book"], "none_free": "refuse"}],
 "stocks": [{"level": "Room.left", "claims": [{"type": "Stay", "states": ["in"], "items": "rec.extras", "quantity": "item.qty"}], "add": [{"action": "put_room", "item": "new.id", "quantity": "1"}]}],
 "balances": [{"name": "credit", "of": "Person", "unit": "count", "opening": "3", "entries": [{"on": {"action": "book"}, "holder": "new.guest", "amount": "0 - 1"}]}],
 "receivables": [{"name": "rent", "of": "Person", "kinds": ["stay"], "apply": "oldest_first", "charges": [{"on": {"move": "Stay.status", "to": ["gone"]}, "debtor": "new.guest", "amount": "coalesce(new.cost, 0)", "due": "today", "kind": "stay"}],
   "payments": {"on": "pay", "debtor": "new.who", "amount": "new.cents", "date": "new.on"}}],
 "calcs": [{"name": "price", "steps": [{"each_day": {"from": "input.from", "to": "input.to", "rate": "night"}}, {"round": "half_up"}]}],
 "rates": {"night": {"gives": "money", "keys": [{"read": "weekday(period)"}], "rows": [{"keys": ["sat"], "value": 90}, {"keys": ["sun"], "value": 80}], "missing": {"value": 50}},
  "tax": {"gives": "decimal", "mode": "graduated", "keys": [{"read": "input.cents", "match": "band"}], "rows": [{"keys": [{"from": 0, "to": 100}], "value": 0.1}, {"keys": [{"from": 100}], "value": 0.2}]}},
 "series": [{"on": "bill", "for_each": {"type": "Person", "where": "row.role = 'guest'"}, "every": {"unit": "month"}, "first": "today", "count": "3", "creates": {"charge": "rent", "debtor": "row.id"}, "amount": {"same": "flat"}}],
 "derived": [{"field": "Stay.nights", "value": "elapsed(row.from, row.to, 'day', 'down')", "worked_out": "live"}, {"field": "Stay.double", "value": "row.nights * 2", "worked_out": "live"}],
 "follow_ons": [{"after": {"action": "leave"}, "each": {"type": "Stay", "where": "row.guest = rec.guest and row.status = 'asked'"}, "do": [{"move": {"to": "gone"}}]}],
 "codes": [{"field": "Stay.code", "make_on": ["book"], "length": 6, "alphabet": "digits", "check": {"action": "leave", "input": "code"}, "max_wrong": 3, "lock": "10min"}],
 "views": {"stays": {"route": "GET /stays", "params": {"from": {"type": "day"}}, "part": {"list": {"over": "Stay", "where": "row.from >= input.from", "sort": ["from desc"], "page": {"size": 10}}}},
  "room": {"route": "GET /rooms/{name}", "params": {"name": {"type": "text"}}, "part": {"one": {"type": "Room", "find": {"name": "input.name"}}}}},
 "waitings": [{"name": "queue", "for": "book", "group": "input.room", "give": "at_once"}]
}`

// with gives the base with changes: pairs of a JSON pointer and a JSON value. An
// empty value takes the place away; a pointer that ends in /- adds to an array.
func with(t *testing.T, changes ...string) string {
	t.Helper()
	var root any
	text := strings.Replace(base, `"calcs": [`, `"calcs": [{"name": "flat", "steps": [{"start": "100"}, {"round": "down"}]}, `, 1)
	if err := json.Unmarshal([]byte(text), &root); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < len(changes); i += 2 {
		var v any
		if changes[i+1] != "" {
			if err := json.Unmarshal([]byte(changes[i+1]), &v); err != nil {
				t.Fatalf("%s: %v", changes[i+1], err)
			}
		}
		root = change(root, strings.Split(changes[i], "/")[1:], v, changes[i+1] == "")
	}
	out, err := json.Marshal(root)
	if err != nil {
		t.Fatal(err)
	}
	return string(out)
}

func change(at any, path []string, v any, remove bool) any {
	last := len(path) == 1
	switch at := at.(type) {
	case map[string]any:
		switch {
		case last && remove:
			delete(at, path[0])
		case last:
			at[path[0]] = v
		default:
			at[path[0]] = change(at[path[0]], path[1:], v, remove)
		}
		return at
	case []any:
		if path[0] == "-" {
			return append(at, v)
		}
		n, _ := strconv.Atoi(path[0])
		switch {
		case last && remove:
			return slices.Delete(at, n, n+1)
		case last:
			at[n] = v
		default:
			at[n] = change(at[n], path[1:], v, remove)
		}
		return at
	}
	return change(map[string]any{}, path, v, remove)
}

func faultsOf(text string) []sheet.Fault {
	s, _, faults := sheet.Parse([]byte(text))
	if faults == nil {
		_, faults = Build(s, nil)
	}
	return faults
}

func TestBaseLoads(t *testing.T) {
	if f := faultsOf(with(t)); f != nil {
		t.Fatalf("%+v", f)
	}
}

func TestLoadFaults(t *testing.T) {
	cases := []struct {
		code    string
		changes []string
	}{
		{"sheet_shape", []string{"/norm", "2"}},
		{"sheet_shape", []string{"/unknown", "1"}},
		{"sheet_shape", []string{"/records/person", `{"fields": {}}`}},
		{"sheet_shape", []string{"/rates/night/rows/0/valid_from", `"2027-02-30"`}},
		{"bad_zone", []string{"/timezone", `"Europe/Nowhere"`}},

		{"duplicate_name", []string{"/records/Room/fields/id", `{"type": "int"}`}},
		{"duplicate_name", []string{"/records/Person/fields/key", `{"type": "text"}`}},
		{"duplicate_name", []string{"/records/Room/fields/rank/options", `["low", "low"]`}},
		{"duplicate_name", []string{"/records/Stay/fields/status", `{"type": "text"}`}},
		{"duplicate_name", []string{"/records/Person/fields/role/options", `["guest", "clerk", "admin"]`}},
		{"duplicate_name", []string{"/lifecycles/0/states", `["asked", "in", "gone", "none"]`}},
		{"duplicate_name", []string{"/calcs/-", `{"name": "flat", "steps": [{"round": "up"}]}`}},
		{"duplicate_name", []string{"/repeat_keys/-", `{"actions": ["book"]}`}},
		{"duplicate_name", []string{"/visibility/-", `{"type": "Stay", "rows": [{"roles": ["clerk"]}]}`}},
		{"duplicate_name", []string{"/calendars/plain/week/mon-tue", `[]`}},
		{"duplicate_name", []string{"/derived/-", `{"field": "Stay.nights", "value": "1", "worked_out": "live"}`}},
		{"duplicate_name", []string{"/views/stays/params/page", `{"type": "int"}`}},
		{"duplicate_name", []string{"/actions/join/input/name/wire", `"role"`}},
		{"duplicate_name", []string{"/waitings/0/name", `"rent"`}},

		{"bad_route", []string{"/actions/join/route", `"POST /health"`}},
		{"bad_route", []string{"/actions/join/route", `"POST /rooms"`}},
		{"bad_route", []string{"/actions/join/route", `"POST /people/{x}"`}},

		{"bad_name", []string{"/actions/book/set/guest", `"actor.nobody"`}},
		{"bad_name", []string{"/actions/book/set/nothing", `"1"`}},
		{"bad_name", []string{"/actions/join/roles", `["boss"]`}},
		{"bad_name", []string{"/actions/join/target/type", `"Nothing"`}},
		{"bad_name", []string{"/guards/0/require", `"row.id = 1"`}},
		{"bad_name", []string{"/guards/0/actions", `["nothing"]`}},
		{"bad_name", []string{"/lifecycles/0/initial", `"out"`}},
		{"bad_name", []string{"/lifecycles/0/timed/0/from", `["none"]`}},
		{"bad_name", []string{"/lifecycles/0/timed/0/at", `"now"`}},
		{"bad_name", []string{"/lifecycles/0/moves/0/action", `"bill"`}},
		{"bad_name", []string{"/errors", `{"nothing": {"status": 400}}`}},
		{"bad_name", []string{"/guards/0/require", `"new.code = 'x'"`}},
		{"bad_name", []string{"/tallies/0/where", `"row.guest = outer.id"`}},
		{"bad_name", []string{"/uniques/1/while", `"row.guest.name = 'x'"`}},
		{"bad_name", []string{"/receivables/0/charges/0/kind", `"other"`}},
		{"bad_name", []string{"/views/stays/part/list/over", `"Nothing"`}},
		{"bad_name", []string{"/derived/1/value", `"new.nights"`}},

		{"bad_expression", []string{"/guards/0/require", `"rec.id ="`}},
		{"bad_expression", []string{"/guards/0/require", `"foo(1) = 1"`}},
		{"bad_expression", []string{"/guards/0/require", `"size(1, 2) = 1"`}},
		{"bad_expression", []string{"/guards/0/require", `"1 < 2 < 3"`}},
		{"bad_expression", []string{"/guards/0/require", `"1 / 0 = 1"`}},
		{"too_complex", []string{"/guards/0/require", `"1+1+1+1+1+1+1+1+1+1+1+1+1 = 1"`}},
		{"too_complex", []string{"/guards/0/require", `"if(true, if(true, if(true, 1, 2), 2), 2) = 1"`}},

		{"bad_type", []string{"/guards/0/require", `"1"`}},
		{"bad_type", []string{"/guards/0/require", `"rec.from = now"`}},
		{"bad_type", []string{"/guards/0/require", `"rec.from < today + 5min"`}},
		{"bad_type", []string{"/guards/0/require", `"rec.status = 'nothing'"`}},
		{"bad_type", []string{"/guards/0/require", `"rec.extras is null"`}},
		{"bad_type", []string{"/guards/0/require", `"rec.guest = rec.room"`}},
		{"bad_type", []string{"/guards/0/require", `"rec.guest.name < 'a'"`}},
		{"bad_type", []string{"/actions/book/set/cost", `"0.5"`}},
		{"bad_type", []string{"/records/Room/fields/beds/default", `"one"`}},
		{"bad_type", []string{"/records/Room/fields/beds/default", `1.5`}},
		{"bad_type", []string{"/calendars/plain/week/mon", `["09:00-09:00"]`}},
		{"bad_type", []string{"/windows/0/calendar", `"days"`}},
		{"bad_type", []string{"/windows/0/step", `"5min"`}},
		{"bad_type", []string{"/views/room/params/name/type", `"int"`}},
		{"bad_type", []string{"/views/stays/part/list/sort", `["extras"]`}},
		{"bad_type", []string{"/intervals/0/before", `"5min"`}},
		{"bad_type", []string{"/rates/night/rows/0/keys/0", `"someday"`}},
		{"bad_pair", []string{"/rates/tax/gives", `"text"`}},

		{"cycle", []string{"/derived/0/value", `"row.double"`}},
		{"cycle", []string{"/calcs/0/steps/0/start", `"calc.price"`}},
		{"cycle", []string{"/tallies/0/where", `"tally.beds = 1"`}},

		{"missing_field", []string{"/actions/book/set/guest", ""}},
		{"missing_field", []string{"/actions/put_room/input/name", `{"type": "text"}`, "/records/Room/fields/beds/default", ""}},
		{"missing_field", []string{"/actions/bill/input/lines", `{"type": "list", "items": {"cents": {"type": "money"}}}`}},

		{"not_writable", []string{"/actions/book/set/n", `"1"`}},
		{"not_writable", []string{"/actions/book/set/status", `"'in'"`}},
		{"not_writable", []string{"/actions/book/set/nights", `"1"`}},
		{"not_writable", []string{"/actions/book/set/code", `"'x'"`}},
		{"not_writable", []string{"/actions/put_room/set", `{"left": "1"}`}},
		{"not_writable", []string{"/actions/leave/set", `{"guest": "actor.id"}`}},
		{"not_writable", []string{"/actions/put_room/set", `{"name": "'x'"}`}},

		{"bad_key", []string{"/actions/put_room/target/find", `{"beds": "1"}`}},
		{"bad_key", []string{"/actions/put_room/target/find", `{"id": "input.r"}`, "/actions/put_room/input/r", `{"type": "ref", "to": "Room"}`}},
		{"bad_key", []string{"/actions/book/input/room", `{"by": "beds"}`}},

		{"bad_pair", []string{"/actions/book/target/find", `{"id": "1"}`}},
		{"bad_pair", []string{"/actions/bill/target/mode", `"create"`, "/actions/more", `{"route": "POST /lines", "target": {"type": "Line", "mode": "create"}, "input": {"cents": {}}}`}},
		{"bad_pair", []string{"/lifecycles/0/moves/-", `{"action": "book", "from": ["none"], "to": "in"}`}},
		{"bad_pair", []string{"/windows/0/whole_until", `"input.to"`, "/windows/0/calendar", ""}},
		{"bad_pair", []string{"/tallies/0/field", `"cost"`}},
		{"bad_pair", []string{"/tallies/1/field", ""}},
		{"bad_pair", []string{"/calcs/1/steps/-", `{"add": "1"}`}},
		{"bad_pair", []string{"/calcs/1/steps/-", `{"start": "1"}`}},
		{"sheet_shape", []string{"/series/0/until", `"today"`}},
		{"bad_pair", []string{"/series/0/every/weekdays", `["mon"]`}},
		{"bad_pair", []string{"/receivables/0/payments/charge", `"null"`}},
		{"bad_pair", []string{"/rates/night/rows/1/keys/0", `"sat"`}},
		{"bad_pair", []string{"/rates/night/mode", `"graduated"`}},
		{"bad_pair", []string{"/uniques/-", `{"type": "Stay", "fields": ["nights"]}`}},
		{"bad_pair", []string{"/waitings/0/for", `"leave"`, "/waitings/0/group", `"rec.room"`}},
		{"bad_pair", []string{"/records/Stay/fields/code/required", "true"}},
		{"bad_pair", []string{"/follow_ons/0/each", ""}},
		{"bad_pair", []string{"/calendars/days/per", ""}},
		{"bad_pair", []string{"/assigns/0/none_free", `"leave_null"`, "/records/Stay/fields/unit/required", "true"}},
		{"bad_pair", []string{"/derived/0/when", `"true"`}},
	}
	for _, c := range cases {
		name := c.code + " " + strings.Join(c.changes, " ")
		faults := faultsOf(with(t, c.changes...))
		if len(faults) == 0 {
			t.Errorf("%s: the sheet loads", name)
		}
		for _, f := range faults {
			if f.Load != c.code {
				t.Errorf("%s: got %s at %s: %s", name, f.Load, f.At, f.Why)
			}
		}
	}
	t.Logf("%d sheets", len(cases))
}

// TestNoPanic breaks the sheet in many random ways: each must load or be refused
// with faults, never stop the program.
func TestNoPanic(t *testing.T) {
	rnd := rand.New(rand.NewPCG(1, 2))
	words := []string{"null", "0", "1", "true", `""`, `"id"`, `"created"`, `"none"`, `"Stay"`, `"Room"`, `"stay"`, `"book"`, `"leave"`, `"input.room"`, `"rec.room"`, `"new.id"`, `"row.id"`,
		`"tally.stays"`, `"calc.price"`, `"rate.night"`, `"balance.credit(actor.id)"`, `"account.rent(actor.id).owed"`, `"stay.nights"`, `"rent.charge"`, `"queue.entry"`, `"Stay.status"`, `"in"`, `["in"]`, `["book"]`, `"now"`, `"day"`, `"text"`, `"ref"`, `"list"`, `{}`, `[]`, `"guest"`, `"extras"`, `"price"`, `"night"`}
	loaded := 0
	for n := range 400 {
		var root any
		if err := json.Unmarshal([]byte(with(t)), &root); err != nil {
			t.Fatal(err)
		}
		for range 1 + rnd.IntN(2) {
			var v any
			_ = json.Unmarshal([]byte(words[rnd.IntN(len(words))]), &v)
			mutate(rnd, root, v)
		}
		text, _ := json.Marshal(root)
		func() {
			defer func() {
				if r := recover(); r != nil {
					t.Errorf("sheet %d: %v\n%s", n, r, debug.Stack())
				}
			}()
			if faultsOf(string(text)) == nil {
				loaded++
			}
		}()
		if t.Failed() {
			return
		}
	}
	t.Logf("%d sheets still load", loaded)
}

// mutate walks down to a random place and changes or removes it.
func mutate(rnd *rand.Rand, at, v any) {
	for {
		switch x := at.(type) {
		case map[string]any:
			keys := slices.Sorted(maps.Keys(x))
			if len(keys) == 0 {
				return
			}
			k := keys[rnd.IntN(len(keys))]
			switch x[k].(type) {
			case map[string]any, []any:
				if rnd.IntN(10) > 0 {
					at = x[k]
					continue
				}
			}
			if rnd.IntN(3) == 0 {
				delete(x, k)
			} else {
				x[k] = v
			}
			return
		case []any:
			if len(x) == 0 {
				return
			}
			i := rnd.IntN(len(x))
			switch x[i].(type) {
			case map[string]any, []any:
				at = x[i]
				continue
			}
			x[i] = v
			return
		}
	}
}
