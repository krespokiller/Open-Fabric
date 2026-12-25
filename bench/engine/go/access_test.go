package main

import (
	"encoding/json"
	"fmt"
	"net/url"
	"slices"
	"strings"
	"testing"

	"engine/internal/jsonx"
)

// TestOthersData looks for a way to the data of another person.
func TestOthersData(t *testing.T) {
	s := start(t, bikes)
	ann := s.must(adminKey, "POST", "/members", `{"name":"ann","secret":"sa"}`)
	bob := s.must(adminKey, "POST", "/members", `{"name":"bob","secret":"sb"}`)
	chief := s.must(adminKey, "POST", "/members", `{"name":"cleo","grade":"chief"}`)
	a, b, c := str(ann, "key"), str(bob, "key"), str(chief, "key")
	s.must(a, "POST", "/notes", `{"text":"of ann","about":1}`)
	s.must(b, "POST", "/notes", `{"text":"of bob"}`)

	// Each sees only his own, in the list and in the number.
	if n := s.must(b, "GET", "/notes", ""); str(n, "total") != "null" && str(n, "count") != "1" || len(at(n, "list").([]any)) != 1 || str(n, "list.0.text") != "of bob" {
		t.Errorf("bob sees %s", jsonx.Append(nil, n))
	}
	// Bob cannot name ann, neither in a body nor as a filter, and gets the same
	// answer as for somebody who does not exist.
	for _, id := range []string{"1", "999"} {
		status, x := s.do(b, "POST", "/notes", `{"text":"x","about":`+id+`}`)
		if status != 404 || str(x, "error") != "unknown_ref" {
			t.Errorf("about %s: %d %s", id, status, jsonx.Append(nil, x))
		}
	}
	// The name of somebody whom the caller does not see.
	s.want(200, `[]`, b, "GET", "/members?name=ann", "")
	// The chief sees all members with null in the place of the secret.
	list := s.must(c, "GET", "/members", "").([]any)
	if len(list) != 3 {
		t.Errorf("the chief sees %d", len(list))
	}
	for i := range list {
		m := list[i].(*jsonx.Object)
		if v, has := m.Get("secret"); v != nil || !has {
			t.Errorf("the chief sees the secret of %s", str(m, "name"))
		}
		if _, has := m.Get("key"); has {
			t.Error("a key is shown again")
		}
	}
	// Acting on the record of another is like acting on none.
	s1, x1 := s.do(b, "POST", "/members/1/spend", `{"n":1}`)
	s2, x2 := s.do(b, "POST", "/members/999/spend", `{"n":1}`)
	if s1 != 404 || s1 != s2 || str(x1, "error") != str(x2, "error") {
		t.Errorf("%d %s and %d %s", s1, jsonx.Append(nil, x1), s2, jsonx.Append(nil, x2))
	}
	// Keys.
	for _, key := range []string{"x", a + "x", strings.ToUpper(a), "", adminKey + " "} {
		if key == "" {
			continue
		}
		if status, _ := s.do(key, "GET", "/notes", ""); status != 401 && !(key == adminKey+" ") {
			t.Errorf("the key %.5s… gets %d", key, status)
		}
	}
	// No answer and no line of the log holds a key.
	for _, key := range []string{a, b, c, adminKey} {
		if strings.Contains(s.stderr.String(), key) {
			t.Error("a key is in the log")
		}
	}
}

// TestRepeatedAnswer asks with the repeat key of somebody else.
func TestRepeatedAnswer(t *testing.T) {
	s := start(t, bikes)
	var keys []string
	for i := range 2 {
		keys = append(keys, str(s.must(adminKey, "POST", "/members", fmt.Sprintf(`{"name":"m%d"}`, i)), "key"))
	}
	s.must(adminKey, "POST", "/models", `{"name":"road","level":9}`)
	order := func(as, body string) (int, any) {
		status, a, err := s.send(request{now: noon, as: as, method: "POST", path: "/orders", headers: map[string]string{"Idempotency-Key": "same"}, body: body})
		if err != nil {
			t.Fatal(err)
		}
		return status, a
	}
	_, first := order(keys[0], `{"lines":[{"model":1,"qty":1}]}`)
	_, other := order(keys[1], `{"lines":[{"model":1,"qty":1}]}`)
	if str(first, "id") == str(other, "id") {
		t.Error("two persons with the same repeat key get one order")
	}
	if _, again := order(keys[0], `{ "lines" : [{"qty":1.0,"model":1}] }`); str(again, "id") != str(first, "id") {
		t.Error("the same body in another writing is another order")
	}
	if status, x := order(keys[0], `{"lines":[{"model":1,"qty":2}]}`); status != 409 && status != 422 {
		t.Errorf("another body: %d %s", status, jsonx.Append(nil, x))
	}
}

var nasty = []string{
	`'; DROP SCHEMA engine CASCADE; --`, `$1`, `%s %d`, `\'`, `"`, `x' OR '1'='1`, "a\nb\tc", `{"a":1}`, `<script>`, "\u202e", "é", "e\u0301", strings.Repeat("ü", 1000), "NULL", "\\x00", "😀",
}

func TestInjectionThroughCalls(t *testing.T) {
	s := start(t, bikes)
	key := str(s.must(adminKey, "POST", "/members", `{"name":"m"}`), "key")
	for _, text := range nasty {
		body, _ := json.Marshal(map[string]string{"text": text})
		n := s.must(key, "POST", "/notes", string(body))
		if str(n, "text") != text {
			t.Errorf("%q came back as %q", text, str(n, "text"))
		}
		found := s.must(key, "GET", "/notes?text="+url.QueryEscape(text), "")
		if str(found, "list.0.text") != text || len(at(found, "list").([]any)) != 1 {
			t.Errorf("%q is not found: %s", text, jsonx.Append(nil, found))
		}
		s.must(adminKey, "PUT", "/names/"+url.PathEscape(text), "")
	}
	// All pages together give each text once.
	var got []string
	for page := 1; ; page++ {
		status, a := s.do(key, "GET", fmt.Sprintf("/notes?page=%d", page), "")
		list, _ := at(a, "list").([]any)
		if status != 200 || len(list) == 0 {
			break
		}
		for i := range list {
			got = append(got, str(list, fmt.Sprint(i)+".text"))
		}
	}
	want := slices.Sorted(slices.Values(nasty))
	if slices.Sort(got); !slices.Equal(got, want) {
		t.Errorf("the pages have %.300q", got)
	}
}

// TestOrder sorts texts as the language of the sheet does, down, nulls last and
// equal ones by their id, over the pages.
func TestOrder(t *testing.T) {
	s := start(t, bikes)
	key := str(s.must(adminKey, "POST", "/members", `{"name":"m"}`), "key")
	for _, text := range []string{"zebra", "Äpfel", "apple", "Zoo", "banana", "apple", "éclair"} {
		s.must(key, "POST", "/notes", `{"text":"`+text+`"}`)
	}
	var got []string
	for page := 1; page <= 4; page++ {
		list := s.must(key, "GET", fmt.Sprintf("/notes?page=%d", page), "")
		for i := range at(list, "list").([]any) {
			got = append(got, str(list, fmt.Sprintf("list.%d.text", i))+str(list, fmt.Sprintf("list.%d.id", i)))
		}
	}
	if fmt.Sprint(got) != "[Zoo4 zebra1 éclair7 banana5 apple3 apple6 Äpfel2]" {
		t.Errorf("the order is %v", got)
	}
}

// TestLongKey puts texts of thousands of characters, which no index row could
// hold, into a Unique key.
func TestLongKey(t *testing.T) {
	s := start(t, bikes)
	var long strings.Builder
	for i := range 1000 {
		fmt.Fprintf(&long, "%x-", i*7919) // hard to compress
	}
	text := long.String()[:4900]
	s.want(201, "", adminKey, "POST", "/bikes", `{"plate":"`+text+`"}`)
	s.want(409, "", adminKey, "POST", "/bikes", `{"plate":"`+text+`"}`)
	s.want(201, "", adminKey, "POST", "/bikes", `{"plate":"`+text+`x"}`)
}

// TestInjectionThroughSheet uses texts of a sheet that end in SQL.
func TestInjectionThroughSheet(t *testing.T) {
	words := []string{"it's", `a"b`, `$$; DROP TABLE x; $$`, `\`, "%", "x'); --"}
	options, _ := json.Marshal(words)
	keys := make([]string, len(words))
	for i, w := range words {
		q, _ := json.Marshal(w)
		keys[i] = string(q)
	}
	lit := strings.ReplaceAll(words[0], "'", "''")
	sheet := fmt.Sprintf(`{"norm":1,"name":"n","timezone":"UTC",
	 "records":{"User":{"fields":{"name":{"type":"text"}}},
	  "Select":{"fields":{"table":{"type":"choice","options":%s,"required":true,"default":%s},"order":{"type":"text","default":%s},"by":{"type":"ref","to":"User"},"user":{"type":"int","number":{"per":["table"]}}}}},
	 "actor":{"type":"User","role":"user","admin_key":"ADMIN_KEY"},
	 "visibility":[{"type":"Select","rows":[{"roles":["user"],"where":"row.table = '%s' or row.by = actor.id and row.table != 'x''); --'"}]}],
	 "actions":{"group":{"route":"POST /s","target":{"type":"Select","mode":"create"},"input":{"table":{},"order":{}},"set":{"by":"actor.id"}},
	  "u":{"route":"POST /u","roles":["admin"],"target":{"type":"User","mode":"create"},"input":{"name":{}}}},
	 "uniques":[{"type":"Select","fields":["order"],"while":"row.table = '%s'"}],
	 "views":{"all":{"route":"GET /s","params":{"t":{"type":"choice","options":%s}},"part":{"list":{"over":"Select","where":"row.table = input.t","sort":["table"]}}}}}`,
		options, keys[1], keys[5], lit, lit, options)
	s := start(t, writeSheet(t, sheet))
	a := str(s.must(adminKey, "POST", "/u", `{"name":"a"}`), "key")
	b := str(s.must(adminKey, "POST", "/u", `{"name":"b"}`), "key")
	for _, k := range keys {
		s.must(a, "POST", "/s", `{"table":`+k+`}`)
	}
	s.want(409, "", a, "POST", "/s", `{"table":`+keys[0]+`}`)
	list := s.must(a, "GET", "/s", "").([]any)
	for i := range list {
		if str(list, fmt.Sprint(i)+".table") != words[i] {
			t.Errorf("place %d: %s", i, jsonx.Append(nil, list[i]))
		}
	}
	if len(list) != len(words)-1 {
		t.Errorf("a sees %d", len(list))
	}
	if list := s.must(b, "GET", "/s", "").([]any); len(list) != 1 || str(list, "0.table") != words[0] {
		t.Errorf("b sees %s", jsonx.Append(nil, list))
	}
	if list := s.must(a, "GET", "/s?t="+url.QueryEscape(words[2]), "").([]any); len(list) != 1 {
		t.Errorf("found %d", len(list))
	}
}
