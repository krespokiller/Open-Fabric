package plan

import (
	"encoding/json"
	"math/rand/v2"
	"runtime/debug"
	"slices"
	"strings"
	"testing"
)

// parts11 puts every ability of version 1.1 into the base.
var parts11 = []string{
	"/norm", `"1.1"`,
	"/records/Trip", `{"fields": {"title": {"type": "text"}, "boss": {"type": "ref", "to": "Person"}, "gone": {"type": "bool"},
		"stops": {"type": "list", "position": "at", "unique_by": "room", "copy": {"label": "room.name"}, "items": {"at": {"type": "int"}, "room": {"type": "ref", "to": "Room", "required": true}, "label": {"type": "text"}, "note": {"type": "text"}}},
		"words": {"type": "list", "min_items": 1, "position": "n", "items": {"n": {"type": "int"}, "word": {"type": "text", "required": true}, "size": {"type": "int"}}},
		"legs": {"type": "list", "items_type": "Leg", "parent": "trip", "position": "nr"}}}`,
	"/records/Leg", `{"fields": {"trip": {"type": "ref", "to": "Trip", "required": true}, "nr": {"type": "int"}, "km": {"type": "int", "required": true}, "driver": {"type": "ref", "to": "Person"}}}`,
	"/actions/travel", `{"route": "POST /trips", "target": {"type": "Trip", "mode": "create"},
		"input": {"title": {}, "boss": {}, "many": {"type": "int", "default": 1},
			"rooms": {"type": "list", "of": {"type": "ref", "to": "Room"}, "repeats": "refuse", "max_items": 5, "as_items": {"list": "stops", "field": "room"}},
			"tags": {"type": "list", "of": {"type": "text", "clean": ["trim"]}, "repeats": "keep"}},
		"make_items": [{"list": "words", "times": "input.many", "max": 5, "fields": {"word": "input.title", "size": "turn"}},
			{"list": "legs", "for_each": {"type": "Room", "where": "row.beds > input.many", "order": ["name"]}, "max": 9, "fields": {"km": "each.beds"}, "when": "has(input.tags, 'x')"}],
		"answer": {"boss": {"$of": "boss", "$fields": {"name": "name"}}, "open": {"$when": "row.gone is null", "$fields": {"title": "title"}},
			"legs": {"$list": "legs", "$fields": {"km": "km", "far": {"$when": "item.km > 5", "$fields": {"km": "km"}}}},
			"again": {"$records": {"over": "Leg", "by": "trip", "where": "row.km > 1 and outer.gone is null", "sort": ["km desc"], "max": 3}, "$fields": "km"}}}`,
	"/actions/arrive", `{"route": "POST /trips/{id}/arrive", "target": {"type": "Trip", "mode": "change"}, "input": {"code": {"type": "text"}}, "set": {"gone": "true"}}`,
	"/follow_ons/-", `{"after": {"action": "arrive"}, "each": {"type": "Trip", "where": "row.boss = rec.boss"}, "do": [{"add_items": {"list": "legs", "max": 1, "fields": {"km": "turn"}}}, {"create": {"type": "Trip", "fields": {"title": "'x'"}, "make_items": [{"list": "words", "max": 1, "fields": {"word": "'x'"}}]}}]}`,
	"/guards/-", `{"actions": ["travel"], "require": "count(input.tags) = count_distinct(input.tags)", "error": "forbidden"}`,
	"/views/people", `{"route": "GET /trips", "part": {"list": {"over": "Person", "fields": {"name": "name", "trips": {"$records": {"over": "Trip", "by": "boss"}, "$fields": {"title": "title", "legs": {"$records": {"over": "Leg", "by": "trip"}}}}}}}}`,
}

func with11(t *testing.T, changes ...string) string {
	t.Helper()
	return with(t, append(slices.Clone(parts11), changes...)...)
}

// callClock ties the lock of a code to the clock of the call.
var callClock = []string{"/codes/0/lock_clock", `"call"`, "/actions/leave/input/when", `{"type": "time", "required": true}`, "/actions/leave/clock", `{"input": "when"}`,
	"/actions/leave/roles", `["admin"]`, "/lifecycles/0/timed", ""}

const (
	travel = "/actions/travel"
	made   = travel + "/make_items/0"
	added  = "/follow_ons/1/do/0/add_items"
	people = "/views/people/part/list/fields"
)

func TestLoadFaults11(t *testing.T) {
	if f := faultsOf(with11(t)); f != nil {
		t.Fatalf("%+v", f)
	}
	cases := []struct {
		code    string
		changes []string
	}{
		{"sheet_shape", []string{"/norm", `1.1`}},
		{"sheet_shape", []string{"/norm", `"1"`}},
		{"sheet_shape", []string{"/norm", `"1.2"`}},

		// Lists of values.
		{"sheet_shape", []string{travel + "/input/tags/repeats", ""}},
		{"sheet_shape", []string{travel + "/input/tags/max_items", "1001"}},
		{"sheet_shape", []string{travel + "/input/tags/of", `{"type": "bool"}`}},
		{"sheet_shape", []string{travel + "/input/tags/unique_by", `"value"`}},
		{"sheet_shape", []string{"/views/stays/params/x", `{"type": "list", "of": {"type": "int"}, "repeats": "keep"}`}},
		{"bad_name", []string{travel + "/input/rooms/as_items/list", `"nothing"`}},
		{"bad_name", []string{travel + "/input/rooms/as_items/field", `"nothing"`}},
		{"bad_type", []string{travel + "/input/rooms/as_items/list", `"title"`}},
		{"bad_type", []string{travel + "/input/rooms/as_items/field", `"note"`}},
		{"bad_type", []string{travel + "/input/rooms/of/to", `"Person"`}},
		{"not_writable", []string{travel + "/input/rooms/as_items/field", `"label"`}},
		{"not_writable", []string{travel + "/input/rooms", `{"type": "list", "of": {"type": "int"}, "repeats": "refuse", "as_items": {"list": "stops", "field": "at"}}`}},
		{"not_writable", []string{travel + "/input/rooms", `{"type": "list", "of": {"type": "ref", "to": "Trip"}, "repeats": "refuse", "as_items": {"list": "legs", "field": "trip"}}`}},
		{"missing_field", []string{travel + "/input/rooms", `{"type": "list", "of": {"type": "text"}, "repeats": "refuse", "as_items": {"list": "stops", "field": "note"}}`}},
		{"bad_pair", []string{travel + "/input/rooms/repeats", `"keep"`}},
		{"bad_pair", []string{travel + "/input/stops", `{}`}},
		{"bad_pair", []string{travel + "/input/more", `{"type": "list", "of": {"type": "ref", "to": "Room"}, "repeats": "refuse", "as_items": {"list": "stops", "field": "room"}}`}},
		{"bad_pair", []string{"/actions/arrive/input/km", `{"type": "list", "of": {"type": "int"}, "repeats": "keep", "as_items": {"list": "legs", "field": "km"}}`}},
		{"bad_type", []string{travel + "/input/stops", `{"type": "list", "of": {"type": "ref", "to": "Room"}, "repeats": "refuse"}`}},
		{"bad_type", []string{travel + "/input/gone", `{"type": "list", "of": {"type": "int"}, "repeats": "refuse"}`}},
		{"bad_type", []string{"/guards/1/require", `"count(input.title) = 1"`}},
		{"bad_type", []string{"/guards/1/require", `"count(1) = 1"`}},
		{"bad_type", []string{"/guards/1/require", `"has(input.tags, 1)"`}},
		{"bad_type", []string{"/guards/1/require", `"has(new.words, 'x')"`}},
		{"bad_type", []string{"/guards/1/require", `"input.tags is null"`}},
		{"bad_type", []string{"/guards/1/require", `"size(input.tags) = 1"`}},
		{"bad_expression", []string{"/guards/1/require", `"has(input.tags)"`}},
		{"bad_expression", []string{"/guards/1/require", `"count(input.tags, 1) = 1"`}},

		// Places.
		{"bad_name", []string{"/records/Trip/fields/words/position", `"nothing"`}},
		{"bad_type", []string{"/records/Trip/fields/stops/position", `"note"`}},
		{"bad_pair", []string{"/records/Trip/fields/words/items/n/default", `1`}},
		{"bad_pair", []string{"/records/Trip/fields/words/items/n/min", `1`}},
		{"not_writable", []string{made + "/fields/n", `"1"`}},

		// Items made by the engine.
		{"sheet_shape", []string{made + "/max", ""}},
		{"sheet_shape", []string{made + "/max", "0"}},
		{"sheet_shape", []string{made + "/max", "1001"}},
		{"sheet_shape", []string{made + "/for_each", `{"type": "Room"}`}},
		{"bad_name", []string{made + "/list", `"nothing"`}},
		{"bad_type", []string{made + "/list", `"title"`}},
		{"bad_type", []string{made + "/times", `"input.title"`}},
		{"bad_type", []string{made + "/when", `"1"`}},
		{"bad_type", []string{made + "/fields/word", `"turn"`}},
		{"bad_name", []string{made + "/fields/word", `"each.name"`}},
		{"bad_name", []string{made + "/times", `"turn"`}},
		{"bad_name", []string{made + "/fields/word", `"rec.title"`}},
		{"bad_name", []string{"/guards/1/require", `"turn = 1"`}},
		{"bad_name", []string{travel + "/make_items/1/for_each/where", `"row.beds > turn"`}},
		{"bad_name", []string{travel + "/make_items/1/fields/km", `"row.beds"`}},
		{"missing_field", []string{travel + "/make_items/1/fields", `{}`}},
		{"missing_field", []string{made + "/when", `"input.many > 0"`}},
		{"missing_field", []string{travel + "/make_items", ""}},
		{"missing_field", []string{"/follow_ons/1/do/1/create/make_items", ""}},
		{"not_writable", []string{travel + "/make_items/1/fields/trip", `"null"`}},
		{"bad_pair", []string{"/actions/arrive/make_items", `[{"list": "words", "max": 1, "fields": {"word": "'x'"}}]`}},
		{"bad_pair", []string{"/records/Trip/fields/crew", `{"type": "list", "items_type": "Person", "parent": "trip"}`, "/records/Person/fields/trip", `{"type": "ref", "to": "Trip", "required": true}`,
			"/actions/join", "", travel + "/make_items/-", `{"list": "crew", "max": 1, "fields": {"name": "'x'", "role": "'guest'"}}`}},
		{"bad_pair", []string{"/follow_ons/1/each", ""}},
		{"bad_name", []string{added + "/list", `"nothing"`}},
		{"bad_name", []string{added + "/fields/km", `"each.id"`}},
		{"not_writable", []string{added + "/fields/nr", `"1"`}},

		// Shapes.
		{"sheet_shape", []string{travel + "/answer", `{"$of": "boss", "$fields": {"name": "name"}}`}},
		{"sheet_shape", []string{travel + "/answer", `{"$when": "true", "$fields": {"title": "title"}}`}},
		{"sheet_shape", []string{travel + "/answer", `{"$records": {"over": "Leg", "by": "trip"}}`}},
		{"sheet_shape", []string{travel + "/answer/boss/$fields", `"name"`}},
		{"sheet_shape", []string{travel + "/answer/boss/$fields", `{"$of": "x", "$fields": {"a": "id"}}`}},
		{"sheet_shape", []string{travel + "/answer/again/$records/max", "1001"}},
		{"bad_name", []string{travel + "/answer/boss/$of", `"nobody"`}},
		{"bad_type", []string{travel + "/answer/boss/$of", `"title"`}},
		{"bad_name", []string{travel + "/answer/boss/$fields/name", `"title"`}},
		{"bad_type", []string{travel + "/answer/open/$when", `"row.title"`}},
		{"bad_name", []string{travel + "/answer/open/$when", `"input.title = 'x'"`}},
		{"bad_name", []string{travel + "/answer/open/$when", `"item.km = 1"`}},
		{"bad_name", []string{travel + "/answer/again/$records/by", `"nothing"`}},
		{"bad_type", []string{travel + "/answer/again/$records/by", `"km"`}},
		{"bad_type", []string{travel + "/answer/again/$records/by", `"driver"`}},
		{"bad_name", []string{travel + "/answer/again/$records/over", `"Nothing"`}},
		{"bad_name", []string{travel + "/answer/again/$records/where", `"rec.id = 1"`}},
		{"bad_type", []string{travel + "/answer/stops", `{"$list": "stops", "$fields": {"x": {"$records": {"over": "Stay", "by": "room"}}}}`}},
		{"too_complex", []string{travel + "/answer/deep", `{"$of": "boss", "$fields": {"trip": {"$of": "trip", "$fields": {"boss": {"$of": "boss", "$fields": {"trip": {"$of": "trip", "$fields": {"id": "id"}}}}}}}}`,
			"/records/Person/fields/trip", `{"type": "ref", "to": "Trip"}`}},
		{"too_complex", []string{travel + "/answer/deep", `{"$of": "boss.trip.boss", "$fields": {"title": "trip.title"}}`, "/records/Person/fields/trip", `{"type": "ref", "to": "Trip"}`}},
		{"too_complex", []string{people + "/trips/$fields/legs/$fields", `{"stays": {"$records": {"over": "Later", "by": "leg"}}}`, "/records/Later", `{"fields": {"leg": {"type": "ref", "to": "Leg"}}}`}},
		{"bad_name", []string{"/actions/join/answer", `{"x": {"$when": "true", "$fields": {"key": "key"}}}`}},

		// The clock of a lock.
		{"bad_pair", []string{"/codes/0/lock_clock", `"call"`}},
		{"sheet_shape", []string{"/codes/0/lock_clock", `"mine"`}},
		{"bad_pair", append(slices.Clone(callClock), "/actions/leave/roles", "")},
		{"bad_pair", append(slices.Clone(callClock), "/actions/leave/roles", `["guest"]`)},
		{"bad_pair", append(slices.Clone(callClock), "/actions/leave/roles", `["public"]`)},
		{"bad_pair", append(slices.Clone(callClock), "/actions/leave/roles", `["admin", "clerk"]`)},
		{"bad_pair", append(slices.Clone(callClock), "/actions/leave/clock", "")},
	}
	for _, c := range cases {
		name := c.code + " " + strings.Join(c.changes, " ")
		faults := faultsOf(with11(t, c.changes...))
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

// TestLoads11 has sheets at the edge of what is allowed.
func TestLoads11(t *testing.T) {
	for _, changes := range [][]string{
		{"/errors", `{"repeated_value": {"code": "twice"}}`},
		{travel + "/input/tags/max_items", "1000"},
		{travel + "/answer/deep", `{"$of": "boss.trip", "$fields": {"name": "boss.name"}}`, "/records/Person/fields/trip", `{"type": "ref", "to": "Trip"}`},
		{travel + "/answer/both", `{"$when": "row.gone is null", "$of": "boss", "$fields": {"n": "name", "deeper": {"$when": "row.points > 1", "$fields": {"p": "points"}}}}`},
		{travel + "/answer/stops", `{"$list": "stops", "$fields": {"room": {"$of": "room", "$fields": {"name": "name"}}, "x": {"$when": "item.at = 1", "$fields": {"at": "at"}}}}`},
		{travel + "/answer/$other", `"title"`},
		{"/codes/0/lock_clock", `"server"`},
		{"/stocks/0/claims/0/quantity", ""}, // the default is 1
		callClock,
		append(slices.Clone(callClock), "/actions/leave/roles", `["guest", "admin"]`, "/codes/0/lock_clock", `"server"`),
	} {
		if f := faultsOf(with11(t, changes...)); f != nil {
			t.Errorf("%s: %+v", strings.Join(changes, " "), f)
		}
	}
}

// TestOldSheets puts the new parts, one by one, into a sheet of version 1.0,
// which knows none of them.
func TestOldSheets(t *testing.T) {
	for _, c := range []struct {
		code    string
		changes []string
	}{
		{"sheet_shape", []string{"/actions/bill/input/tags", `{"type": "list", "of": {"type": "text"}, "repeats": "keep"}`}},
		{"sheet_shape", []string{"/records/Bill/fields/lines/position", `"cents"`}},
		{"sheet_shape", []string{"/actions/bill/make_items", `[{"list": "lines", "max": 1, "fields": {"cents": "1"}}]`}},
		{"sheet_shape", []string{"/follow_ons/0/do/-", `{"add_items": {"list": "extras", "max": 1, "fields": {"qty": "1"}}}`}},
		{"sheet_shape", []string{"/codes/0/lock_clock", `"server"`}},
		{"sheet_shape", []string{"/actions/bill/answer", `{"x": {"$when": "true", "$fields": {"a": "title"}, "b": 1}}`}},
		{"bad_name", []string{"/errors", `{"repeated_value": {"status": 409}}`}},
		{"bad_expression", []string{"/guards/0/require", `"count(input.code) = 1"`}},
		{"bad_expression", []string{"/guards/0/require", `"count_distinct(input.code) = 1"`}},
		{"bad_expression", []string{"/guards/0/require", `"has(input.code, 'x')"`}},
		{"bad_name", []string{"/guards/0/require", `"turn = 1"`}},
		{"bad_name", []string{"/guards/0/require", `"each.id = 1"`}},
		{"bad_name", []string{"/actions/bill/answer", `{"x": {"$records": {"over": "Line", "by": "bill"}}}`}},
	} {
		name := strings.Join(c.changes, " ")
		faults := faultsOf(with(t, c.changes...))
		if len(faults) == 0 {
			t.Errorf("%s: the sheet loads", name)
		}
		for _, f := range faults {
			if f.Load != c.code {
				t.Errorf("%s: got %s at %s: %s, not %s", name, f.Load, f.At, f.Why, c.code)
			}
		}
	}
}

// TestNoPanic11 is TestNoPanic for the new parts.
func TestNoPanic11(t *testing.T) {
	rnd := rand.New(rand.NewPCG(3, 4))
	words := []string{"null", "0", "1", "true", `""`, `"id"`, `"turn"`, `"each.name"`, `"each.id"`, `"input.tags"`, `"count(input.tags)"`, `"has(input.rooms, row.id)"`, `"Trip"`, `"Leg"`, `"trip"`, `"boss"`, `"stops"`, `"legs"`, `"words"`, `"at"`, `"nr"`, `"title"`,
		`"keep"`, `"refuse"`, `"text"`, `"ref"`, `"list"`, `"int"`, `{}`, `[]`, `"row.km > 1"`, `"outer.id"`, `"item.km"`, `"create"`, `"change"`, `"call"`, `{"$of": "boss", "$fields": {"a": "id"}}`, `{"$records": {"over": "Trip", "by": "boss"}}`, `{"list": "legs", "max": 1, "fields": {"km": "1"}}`}
	base := with11(t)
	loaded := 0
	for n := range 300 {
		var root any
		if err := json.Unmarshal([]byte(base), &root); err != nil {
			t.Fatal(err)
		}
		sheet := root.(map[string]any)
		for range 1 + rnd.IntN(2) {
			var v any
			_ = json.Unmarshal([]byte(words[rnd.IntN(len(words))]), &v)
			at := []any{sheet["records"].(map[string]any)["Trip"], sheet["records"].(map[string]any)["Leg"], sheet["actions"].(map[string]any)["travel"], sheet["follow_ons"], sheet["views"].(map[string]any)["people"]}
			mutate(rnd, at[rnd.IntN(len(at))], v)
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
