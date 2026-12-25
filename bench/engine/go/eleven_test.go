package main

import (
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"engine/internal/jsonx"
)

// The tests of what version 1.1 adds: lists of values, items made by the engine,
// shapes over other records, and the lock with the clock of the call.

const camps = "testdata/camps.json"

func text(j any) string { return string(jsonx.Append(nil, j)) }

// TestValues sends lists of plain values.
func TestValues(t *testing.T) {
	s := start(t, camps)
	for i, tool := range []string{"axe", "saw", "pot"} {
		s.must(adminKey, "POST", "/tools", fmt.Sprintf(`{"name":%q,"price":%d}`, tool, 40*(i+1)))
	}
	secret := str(s.must(adminKey, "POST", "/tools", `{"name":"gun","secret":true}`), "id")
	guide := str(s.must(adminKey, "POST", "/people", `{"name":"g"}`), "key")

	// Order and repeated values are kept, copies and places are filled, and a
	// Calculation reads the values.
	s.must(adminKey, "POST", "/camps", `{"name":"x","how_many":0}`)
	s.want(200, `[{"name":"x","children":[]}]`, adminKey, "GET", "/all", "")
	a := s.must(adminKey, "POST", "/camps", `{"name":"y","tools":[2,1,2],"the signs":[" b","a "],"days":["p","p"],"how_many":0}`)
	if got := text(a); got != `{"id":2,"cost":400,"tools":[{"at":1,"label":"saw","qty":1},{"at":2,"label":"axe","qty":1},{"at":3,"label":"saw","qty":1}],"signs":["b","a"],"days":[{"nr":1,"note":"p"},{"nr":2,"note":"p"}]}` {
		t.Errorf("a camp: %s", got)
	}
	// Not sent is empty.
	a = s.must(adminKey, "POST", "/camps", `{"name":"y","how_many":0}`)
	if got := text(a); got != `{"id":3,"cost":0,"tools":[],"signs":[],"days":[]}` {
		t.Errorf("an empty camp: %s", got)
	}

	many := "[" + strings.TrimSuffix(strings.Repeat("1,", 1000), ",") + "]"
	for _, c := range []struct {
		status     int
		code, body string
	}{
		{400, "repeated_value", `{"name":"z","how_many":0,"the signs":["a","b"," a "]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":["a","a",""]}`}, // before the repeated value
		{400, "bad_input", `{"name":"z","how_many":"0","the signs":["a","a"]}`},
		{400, "bad_input", `{"how_many":0,"the signs":["a","a"]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":["a",null]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":["a",1]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":["a",["b"]]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":[{"word":"a"}]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":[{"value":"a"}]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":null}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":"a"}`},
		{400, "bad_input", `{"name":"z","how_many":0,"the signs":["a","b","c","d"]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"tools":[1.5]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"tools":["1"]}`},
		{400, "bad_input", `{"name":"z","how_many":0,"tools":` + many[:len(many)-1] + `,1]}`},
		{404, "unknown_ref", `{"name":"z","how_many":0,"tools":[1,99]}`},
		{404, "unknown_ref", `{"name":"z","how_many":0,"tools":[1,99],"guide":99}`},
		{201, "null", `{"name":"z","how_many":0,"tools":` + many + `}`},
	} {
		status, a := s.do(adminKey, "POST", "/camps", c.body)
		if status != c.status || str(a, "error") != c.code {
			t.Errorf("%.90s: %d %.300s, not %d %s", c.body, status, text(a), c.status, c.code)
		}
	}
	// A record that the caller does not reach is like one that is not there.
	for _, id := range []string{secret, "999"} {
		status, a := s.do(guide, "POST", "/camps", `{"name":"z","how_many":0,"tools":[1,`+id+`]}`)
		if status != 404 || text(a) != `{"error":"unknown_ref","message":"unknown_ref"}` {
			t.Errorf("tool %s: %d %s", id, status, text(a))
		}
	}

	// In mode `change` the list is replaced as a whole, or left if it was not sent.
	s.want(200, `{"signs":[{"at":1,"word":"q"},{"at":2,"word":"b"}]}`, adminKey, "POST", "/camps/2/signs", `{"signs":["q","b"]}`)
	s.want(200, `{"signs":[{"at":1,"word":"q"},{"at":2,"word":"b"}]}`, adminKey, "POST", "/camps/2/signs", `{}`)
	s.want(200, `{"signs":[]}`, adminKey, "POST", "/camps/2/signs", `{"signs":[]}`)

	// The functions, and values that name a record by its key.
	for _, c := range []struct {
		status     int
		code, body string
	}{
		{201, "null", `{"tools":["axe"],"sizes":[1,2,1],"age":3}`},
		{201, "null", `{}`},
		{201, "null", `{"tools":[],"sizes":[5]}`}, // has(l, null) is false
		{400, "too_dear", `{"tools":["axe","saw"]}`},
		{400, "sizes", `{"sizes":[1,1,1]}`},
		{400, "sizes", `{"sizes":[1,3],"age":3}`},
		{400, "bad_input", `{"sizes":[0]}`},
		{400, "bad_input", `{"sizes":[10]}`},
		{400, "repeated_value", `{"tools":["axe","axe"]}`},
		{404, "unknown_ref", `{"tools":["axe","none"]}`},
	} {
		body := `{"name":"c","camp":1` + strings.TrimSuffix(","+c.body[1:], ",}")
		if !strings.HasSuffix(body, "}") {
			body += "}"
		}
		status, a := s.do(adminKey, "POST", "/picks", body)
		if status != c.status || str(a, "error") != c.code {
			t.Errorf("%s: %d %s, not %d %s", body, status, text(a), c.status, c.code)
		}
	}
}

// TestMadeItems lets the engine make items.
func TestMadeItems(t *testing.T) {
	s := start(t, camps)
	for i, tool := range []string{"axe", "saw", "pot", "rich"} {
		s.must(adminKey, "POST", "/tools", fmt.Sprintf(`{"name":%q,"price":%d}`, tool, 60*(i+1)))
	}
	// After the items that were sent, in the order of the makers.
	a := s.must(adminKey, "POST", "/camps", `{"name":"rich","tools":[1],"days":["sent"],"how_many":2,"more":1}`)
	if got := text(at(a, "days")); got != `[{"nr":1,"note":"sent"},{"nr":2,"note":"made"},{"nr":3,"note":"made"},{"nr":4,"note":null}]` {
		t.Errorf("days: %s", got)
	}
	if got := text(at(a, "tools")); got != `[{"at":1,"label":"axe","qty":1},{"at":2,"label":"pot","qty":10},{"at":3,"label":"saw","qty":20}]` {
		t.Errorf("tools: %s", got)
	}
	s.want(200, `[{"name":"rich","children":[]}]`, adminKey, "GET", "/all", "")

	for _, c := range []struct {
		status     int
		code, body string
	}{
		{409, "no_value", `{"name":"a"}`},
		{201, "null", `{"name":"a","how_many":-5}`},
		{201, "null", `{"name":"a","how_many":1000}`},
		{409, "too_many", `{"name":"a","how_many":1001}`},
		{409, "too_many", `{"name":"a","how_many":9007199254740991}`},
		{201, "null", `{"name":"a","how_many":999,"more":1}`},
		{409, "too_many", `{"name":"a","how_many":1000,"more":1}`}, // together
		{409, "too_many", `{"name":"a","how_many":0,"more":601}`},
		{201, "null", `{"name":"a","how_many":1000,"days":["not counted"]}`},
	} {
		status, a := s.do(adminKey, "POST", "/camps", c.body)
		if status != c.status || str(a, "error") != c.code {
			t.Errorf("%s: %d %.200s, not %d %s", c.body, status, text(a), c.status, c.code)
		}
	}
	if n := len(s.must(adminKey, "GET", "/all", "").([]any)); n != 5 {
		t.Errorf("%d camps are there, not 5: a refused call has left something", n)
	}
	// More tools that match than the `max` of the maker.
	s.must(adminKey, "POST", "/tools", `{"name":"boat","price":900}`)
	s.want(409, `{"error":"too_many","message":"too_many"}`, adminKey, "POST", "/camps", `{"name":"rich","how_many":0}`)

	// Added by a Follow-on, at the end, and the rules look at the whole list.
	camp := str(s.must(adminKey, "POST", "/camps", `{"name":"b","how_many":1,"the signs":["x"]}`), "id")
	s.want(200, `{"days":[1,2,3],"signs":[{"at":1,"word":"x"},{"at":2,"word":"y"}]}`, adminKey, "POST", "/camps/"+camp+"/pass", `{"n":2,"word":"y"}`)
	s.want(200, `{"days":[1,2,3],"signs":[{"at":1,"word":"x"},{"at":2,"word":"y"}]}`, adminKey, "POST", "/camps/"+camp+"/pass", `{"n":0}`)
	s.want(409, `{"error":"bad_record","message":"bad_record"}`, adminKey, "POST", "/camps/"+camp+"/pass", `{"n":1,"word":"x"}`)
	s.want(409, "", adminKey, "POST", "/camps/"+camp+"/pass", `{"n":1001}`)
	s.must(adminKey, "POST", "/camps/"+camp+"/pass", `{"n":1000}`)
	s.want(409, `{"error":"bad_record","message":"bad_record"}`, adminKey, "POST", "/camps/"+camp+"/pass", `{"n":998}`)
	days := at(s.must(adminKey, "POST", "/camps/"+camp+"/pass", `{"n":997}`), "days").([]any)
	if len(days) != 2000 || text(days[1999]) != "2000" {
		t.Errorf("%d days, the last is %s", len(days), text(days[len(days)-1]))
	}

	// A Follow-on makes a record with items.
	twin := str(s.must(adminKey, "POST", "/camps", `{"name":"t","how_many":2}`), "id")
	first := str(at(s.must(adminKey, "GET", "/camps/"+twin, ""), "days"), "0.id")
	s.must(adminKey, "POST", "/days/"+first, `{"note":"twin"}`)
	all := s.must(adminKey, "GET", "/all", "").([]any)
	if str(all[len(all)-1], "name") != "twin" {
		t.Fatalf("there is no twin: %s", text(all))
	}
	var next int
	_, _ = fmt.Sscan(twin, &next)
	got := s.must(adminKey, "GET", fmt.Sprintf("/camps/%d", next+1), "")
	if str(got, "name") != "twin" || str(got, "days.0.note") != "made" || str(got, "days.1.note") != "twin" || str(got, "days.1.nr") != "2" {
		t.Errorf("the twin: %s", text(got))
	}
}

// people makes a guide, another guide and a boss, and gives their keys.
func (s *server) people() (ann, bob, boss string) {
	return str(s.must(adminKey, "POST", "/people", `{"name":"ann"}`), "key"),
		str(s.must(adminKey, "POST", "/people", `{"name":"bob"}`), "key"),
		str(s.must(adminKey, "POST", "/people", `{"name":"cleo","kind":"boss"}`), "key")
}

// TestShapes looks at `$of`, `$when` and `$records` as different callers.
func TestShapes(t *testing.T) {
	s := start(t, camps)
	ann, bob, boss := s.people()
	s.must(adminKey, "POST", "/tools", `{"name":"axe","price":10}`)
	s.must(adminKey, "POST", "/tools", `{"name":"gun","price":500,"secret":true}`)
	s.must(adminKey, "POST", "/camps", `{"name":"lake","guide":1,"tools":[1,2],"how_many":4}`)
	s.must(adminKey, "POST", "/camps", `{"name":"wood","how_many":0}`)
	for _, c := range []string{`"zoe","by":1,"age":12`, `"max","by":2,"age":5`, `"Émile","by":1,"age":5`, `"lake","by":1`} {
		s.must(adminKey, "POST", "/picks", `{"camp":1,"name":`+c+`}`)
	}
	for _, w := range []string{`1,"words":"c"`, `1,"words":"a","own":true`, `1,"words":"b"`, `2,"words":"z","own":true`, `2,"words":"d"`} {
		s.must(adminKey, "POST", "/wishes", `{"child":`+w+`}`)
	}
	s.must(adminKey, "POST", "/days/2", `{"note":"hidden","helper":1}`)

	const day = `{"id":2,"nr":2,"note":null,"helper":1,"camp":1}`
	s.want(200, `{"name":"lake","guide":{"id":1,"name":"ann"},"plain":"ann","tools":[{"at":1,"tool":{"name":"axe"},"dear":null},{"at":2,"tool":null,"dear":{"qty":1}}],"first":["zoe"],"days":[`+order(s, day)+`],`+
		`"children":[{"name":"Émile","age":5,"camp":1,"wishes":[]},{"name":"zoe","age":null,"camp":1,"wishes":["b","c"]}]}`, ann, "GET", "/camps/1", "")
	s.want(200, `{"name":"lake","guide":null,"plain":null,"tools":[{"at":1,"tool":{"name":"axe"},"dear":null},{"at":2,"tool":null,"dear":{"qty":1}}],"first":["max"],"days":[],`+
		`"children":[{"name":"max","age":5,"camp":1,"wishes":["d"]}]}`, bob, "GET", "/camps/1", "")
	got := s.must(boss, "GET", "/camps/1", "")
	if text(at(got, "children")) != `[{"name":"Émile","age":5,"camp":1,"wishes":[]},{"name":"max","age":5,"camp":1,"wishes":["d"]},{"name":"zoe","age":12,"camp":1,"wishes":["a","b"]}]` ||
		len(at(got, "days").([]any)) != 3 || str(got, "days.1.note") != "hidden" || str(got, "tools.1.tool.name") != "gun" {
		t.Errorf("the boss: %s", text(got))
	}

	// A hidden reference: `$of` is null, and the record is in no `$records` that
	// goes through it, also not where only the first one is asked for.
	s.must(adminKey, "POST", "/camps/1/close", `{"closed":true}`)
	s.must(adminKey, "POST", "/children/1/hush", `{"hush":true}`)
	got = s.must(boss, "GET", "/camps/1", "")
	if text(at(got, "guide")) != "null" || str(got, "plain") != "ann" || text(at(got, "first")) != `["Émile"]` || len(at(got, "children").([]any)) != 2 {
		t.Errorf("the boss, with hidden references: %s", text(got))
	}
	s.want(200, `[{"name":"ann","charge_of":[]},{"name":"bob","charge_of":[]},{"name":"cleo","charge_of":[]}]`, boss, "GET", "/people", "")
	s.must(adminKey, "POST", "/camps", `{"name":"empty","guide":1,"how_many":0}`)
	s.want(200, `[{"name":"ann","charge_of":["lake"]}]`, ann, "GET", "/people", "")

	// Many records of the outer level in one answer.
	s.want(200, `[{"name":"empty","children":[]},{"name":"lake","children":[{"name":"max","wishes":[{"words":"d"}]}]},{"name":"wood","children":[]}]`, bob, "GET", "/all", "")
}

// order puts the keys of a default shape into the order in which the engine
// writes them, which the norm leaves open.
func order(s *server, want string) string {
	s.t.Helper()
	w, _ := jsonx.Parse([]byte(want))
	got := s.must(adminKey, "GET", "/camps/1", "")
	o := jsonx.NewObject()
	for _, k := range at(got, "days.0").(*jsonx.Object).Keys {
		v, _ := w.(*jsonx.Object).Get(k)
		o.Set(k, v)
	}
	return text(o)
}

// TestRepeatedShapes gives an answer with other records again, after what the
// caller may see has changed.
func TestRepeatedShapes(t *testing.T) {
	s := start(t, camps)
	ann, bob, _ := s.people()
	s.must(adminKey, "POST", "/camps", `{"name":"lake","guide":1,"how_many":0}`)
	s.must(adminKey, "POST", "/picks", `{"camp":1,"name":"zoe","by":1}`)
	s.must(adminKey, "POST", "/picks", `{"camp":1,"name":"max","by":2}`)
	s.must(adminKey, "POST", "/picks", `{"camp":1,"name":"eli","by":1}`)
	s.must(adminKey, "POST", "/wishes", `{"child":1,"words":"w"}`)
	show := func(as, key string) string {
		status, a, err := s.send(request{now: noon, as: as, method: "POST", path: "/camps/1/show", headers: map[string]string{"Idempotency-Key": key}})
		if err != nil || status != 200 {
			t.Fatal(status, text(a), err)
		}
		return text(a)
	}
	check := func(what, got, want string) {
		t.Helper()
		if got != want {
			t.Errorf("%s: %s, not %s", what, got, want)
		}
	}
	const first = `{"guide":{"name":"ann"},"open":{"name":"lake"},"children":[{"name":"eli","wishes":[]},{"name":"zoe","wishes":["w"]}]}`
	check("ann", show(ann, "a"), first)
	check("bob", show(bob, "b"), `{"guide":null,"open":{"name":"lake"},"children":[{"name":"max","wishes":[]}]}`)

	// New records, a closed camp and another guide do not change what was given.
	s.must(adminKey, "POST", "/camps/1/close", `{"closed":true}`)
	s.must(adminKey, "POST", "/picks", `{"camp":1,"name":"new","by":1}`)
	s.must(adminKey, "POST", "/wishes", `{"child":1,"words":"later"}`)
	s.must(adminKey, "POST", "/children/2/hush", `{"by":1}`)
	check("ann again", show(ann, "a"), first)
	check("bob again", show(bob, "b"), `{"guide":null,"open":{"name":"lake"},"children":[]}`)
	// What is out of reach goes, and comes back with the reach.
	s.must(adminKey, "POST", "/children/1/hush", `{"by":2}`)
	check("ann without zoe", show(ann, "a"), `{"guide":{"name":"ann"},"open":{"name":"lake"},"children":[{"name":"eli","wishes":[]}]}`)
	s.must(adminKey, "POST", "/children/1/hush", `{"by":1}`)
	check("ann with zoe", show(ann, "a"), first)

	// An object that was null because of the reach is there when the caller gets it.
	s.must(adminKey, "POST", "/people/2/kind", `{"kind":"boss"}`)
	check("bob as boss, the reference is hidden", show(bob, "b"), `{"guide":null,"open":{"name":"lake"},"children":[{"name":"max","wishes":[]}]}`)
	s.must(adminKey, "POST", "/camps/1/close", `{"closed":false}`)
	check("bob as boss", show(bob, "b"), `{"guide":{"name":"ann"},"open":{"name":"lake"},"children":[{"name":"max","wishes":[]}]}`)
}

// TestCallClock locks a code by the time that the calls say.
func TestCallClock(t *testing.T) {
	s := start(t, camps)
	s.must(adminKey, "POST", "/camps", `{"name":"lake","how_many":0}`)
	child := func() (id, pin string) {
		a := s.must(adminKey, "POST", "/picks", `{"camp":1,"name":"zoe"}`)
		return str(a, "id"), str(a, "pin")
	}
	try := func(id, pin, at, want string) {
		t.Helper()
		status, a := s.do(adminKey, "POST", "/children/"+id+"/back", fmt.Sprintf(`{"pin":%q,"at":%q}`, pin, at))
		got := fmt.Sprint(status)
		if status >= 400 {
			got = str(a, "error")
		}
		if got != want {
			t.Errorf("at %s: %s, not %s", at, got, want)
		}
	}
	id, pin := child()
	try(id, "x", "2027-02-01T10:00:00Z", "wrong_code")
	try(id, "x", "2027-02-01T09:00:00Z", "wrong_code") // the later time is kept
	try(id, pin, "2027-02-01T09:29:59Z", "code_locked")
	try(id, pin, "2027-02-01T10:29:59Z", "code_locked")
	try(id, "x", "2027-02-01T10:30:00Z", "wrong_code") // ends the lock and counts as the first
	try(id, pin, "2027-02-01T09:00:00Z", "200")
	// A right code after the lock ends it for every time.
	id, pin = child()
	try(id, "x", "2027-02-01T10:00:00Z", "wrong_code")
	try(id, "x", "2027-02-01T10:00:00Z", "wrong_code")
	try(id, pin, "2027-02-01T11:00:00Z", "200")
	try(id, pin, "2027-02-01T10:00:00Z", "200")
	// The end of a lock may lie after the last time that can be written.
	id, pin = child()
	try(id, "x", "2999-12-31T22:59:00Z", "wrong_code")
	try(id, "x", "2999-12-31T22:59:00Z", "wrong_code")
	try(id, pin, "2999-12-31T22:59:59Z", "code_locked")
	// Tries at the same moment, in time and outside.
	id, _ = child()
	same(t, "wrong codes", together(9, func(i int) (int, any) {
		return s.do(adminKey, "POST", "/children/"+id+"/back", fmt.Sprintf(`{"pin":"x","at":"2027-02-01T10:0%d:00Z"}`, i))
	}), "map[409 code_locked:7 409 wrong_code:2]")
}

// TestMadeTogether adds items to one list from many calls at once.
func TestMadeTogether(t *testing.T) {
	run := func(t *testing.T, s *server) {
		s.must(adminKey, "POST", "/camps", `{"name":"lake","how_many":0}`)
		same(t, "passes", together(12, func(i int) (int, any) {
			return s.do(adminKey, "POST", "/camps/1/pass", fmt.Sprintf(`{"n":2,"word":"w%d"}`, i%6))
		}), "map[200:6 409 bad_record:6]")
		a := s.must(adminKey, "POST", "/camps/1/pass", `{"n":0}`)
		if got := text(at(a, "days")); got != `[1,2,3,4,5,6,7,8,9,10,11,12]` {
			t.Errorf("the places are %s", got)
		}
		for i, x := range at(a, "signs").([]any) {
			if str(x, "at") != fmt.Sprint(i+1) {
				t.Errorf("sign %d has the place %s", i+1, str(x, "at"))
			}
		}
	}
	t.Run("one process", func(t *testing.T) { run(t, start(t, camps)) })
	t.Run("without the gate", func(t *testing.T) { run(t, startWithoutGate(t, camps)) })
}

// TestWaitingValues keeps a list of values in a Waiting list.
func TestWaitingValues(t *testing.T) {
	s := start(t, camps)
	ann, bob, _ := s.people()
	seat := str(s.must(ann, "POST", "/seats", `{"row":1,"names":["a"]}`), "id")
	s.want(400, `{"error":"repeated_value","message":"repeated_value"}`, bob, "POST", "/seats", `{"row":1,"names":["a"," a"]}`)
	if status, a := s.do(bob, "POST", "/seats", `{"row":1,"names":[" z","b"]}`); status != 202 {
		t.Fatalf("%d %s", status, text(a))
	}
	s.want(200, `[]`, bob, "GET", "/seats", "")
	s.must(ann, "POST", "/seats/"+seat+"/stand", "")
	s.want(200, `[{"state":"taken","names":[{"n":1,"name":"z"},{"n":2,"name":"b"}]}]`, bob, "GET", "/seats", "")
}

// fillCamp puts one camp with n children, each with m wishes, straight into the
// tables, which no caller could do as fast.
func (s *server) fillCamp(children, wishes int) {
	s.t.Helper()
	ctx := context.Background()
	c, err := pgx.Connect(ctx, s.db)
	if err != nil {
		s.t.Fatal(err)
	}
	defer func() { _ = c.Close(ctx) }()
	_, err = c.Exec(ctx, fmt.Sprintf(`
		INSERT INTO engine."Child" (id, created, name, camp, by, hush) SELECT i, now(), 'child ' || i, 1, 1, false FROM generate_series(1, %d) AS i;
		INSERT INTO engine."Wish" (id, created, child, words, own) SELECT (i - 1) * %d + j, now(), i, 'wish ' || (j * 7919 %% 1000), false FROM generate_series(1, %d) AS i, generate_series(1, %d) AS j;
		SELECT setval('engine."Child:id"', 1000000), setval('engine."Wish:id"', 1000000);
		ANALYZE`, children, wishes, children, wishes))
	if err != nil {
		s.t.Fatal(err)
	}
}

// TestManyRecords gives the largest answer, and refuses one record more.
func TestManyRecords(t *testing.T) {
	s := start(t, camps)
	ann, _, boss := s.people()
	s.must(adminKey, "POST", "/camps", `{"name":"lake","how_many":0}`)
	s.fillCamp(100, 99)
	for _, who := range []struct{ name, key string }{{"admin", adminKey}, {"guide", ann}, {"boss", boss}} {
		for _, path := range []string{"GET /all", "POST /camps/1/show"} {
			method, path, _ := strings.Cut(path, " ")
			for range 2 { // the first call also fills the caches of PostgreSQL
				began := time.Now()
				a := s.must(who.key, method, path, "")
				took := time.Since(began)
				list := at(a, "children")
				if method == "GET" {
					list = at(a, "0.children")
				}
				n := 0
				for _, x := range list.([]any) {
					n += 1 + len(at(x, "wishes").([]any))
				}
				if n != 10000 {
					t.Errorf("%s, %s: %d records", who.name, path, n)
				}
				t.Logf("%s, %s: 10 000 records in %v", who.name, path, took)
			}
		}
	}
	if status, a := s.do(ann, "GET", "/camps/1", ""); status != 200 || len(at(a, "children.0.wishes").([]any)) != 2 {
		t.Errorf("with a max: %d %.200s", status, text(a))
	}
	s.must(adminKey, "POST", "/wishes", `{"child":1,"words":"one more"}`)
	for _, key := range []string{adminKey, ann, boss} {
		s.want(409, `{"error":"too_many","message":"too_many"}`, key, "GET", "/all", "")
		s.want(409, `{"error":"too_many","message":"too_many"}`, key, "POST", "/camps/1/show", "")
	}
}
