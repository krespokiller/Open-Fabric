package sheet

import (
	_ "embed"
	"fmt"
	"math/big"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"engine/internal/jsonx"
)

// The schema of the norm, copied as it is. It decides which keys and JSON types
// a sheet may have, so the engine reads it and does not repeat it in code.
//
//go:embed norm.schema.json
var schemaText []byte

// A shape checks a JSON value against the part of JSON Schema 2020-12 that
// norm.schema.json uses. A keyword that it does not know stops the program at
// the first check, so a new schema cannot be obeyed only in part.
type shape struct {
	defs     *jsonx.Object
	patterns map[string]*regexp.Regexp
	first    bool // stop at the first fault
}

// checkShape gives the places where the sheet breaks the schema.
func checkShape(doc any) []Fault {
	root, err := jsonx.Parse(schemaText)
	if err != nil {
		panic(err)
	}
	r := root.(*jsonx.Object)
	defs, _ := r.Get("$defs")
	s := &shape{defs: defs.(*jsonx.Object), patterns: map[string]*regexp.Regexp{}}
	return s.check(r, doc, "")
}

// ok says whether a value has a shape. It stops at the first fault: the forms of
// an answer stand inside one another, and to try each of them to the end at each
// depth would take a time that doubles with every step down.
func (s *shape) ok(schema, v any) bool {
	quick := *s
	quick.first = true
	return len(quick.check(schema, v, "")) == 0
}

func (s *shape) check(schema, v any, at string) []Fault {
	if b, ok := schema.(bool); ok {
		if b {
			return nil
		}
		return []Fault{{Load: "sheet_shape", At: at, Why: "this key is not allowed here"}}
	}
	o := schema.(*jsonx.Object)
	var bad []Fault
	why := ""
	fail := func(ok bool) {
		if f := (Fault{Load: "sheet_shape", At: at, Why: why}); !ok && !slices.Contains(bad, f) {
			bad = append(bad, f)
		}
	}
	obj, isObj := v.(*jsonx.Object)
	arr, isArr := v.([]any)
	str, isStr := v.(string)
	n, isNum := v.(jsonx.Number)
	for _, key := range o.Keys {
		if s.first && bad != nil {
			return bad
		}
		arg, _ := o.Get(key)
		why = key
		if text := jsonx.Append(nil, arg); !s.first && len(text) < 100 {
			why += " " + string(text)
		}
		switch key {
		case "$schema", "$id", "$defs", "title", "description", "then", "else":
		case "$ref":
			def, _ := s.defs.Get(strings.TrimPrefix(arg.(string), "#/$defs/"))
			bad = append(bad, s.check(def, v, at)...)
		case "type":
			fail(hasType(arg, v))
		case "const":
			fail(jsonx.Canonical(arg) == jsonx.Canonical(v))
		case "enum":
			found := false
			for _, e := range arg.([]any) {
				found = found || jsonx.Canonical(e) == jsonx.Canonical(v)
			}
			fail(found)
		case "allOf":
			for _, sub := range arg.([]any) {
				bad = append(bad, s.check(sub, v, at)...)
			}
		case "anyOf", "oneOf":
			matches := 0
			for _, sub := range arg.([]any) {
				if matches == 1 && key == "anyOf" {
					break
				}
				if s.ok(sub, v) {
					matches++
				}
			}
			fail(matches == 1)
		case "not":
			fail(!s.ok(arg, v))
		case "if":
			branch := "then"
			if !s.ok(arg, v) {
				branch = "else"
			}
			if sub, ok := o.Get(branch); ok {
				bad = append(bad, s.check(sub, v, at)...)
			}
		case "required":
			for _, k := range arg.([]any) {
				if isObj {
					_, has := obj.Get(k.(string))
					why = "missing: " + k.(string)
					fail(has)
				}
			}
		case "dependentRequired":
			for _, k := range arg.(*jsonx.Object).Keys {
				if !isObj {
					break
				}
				needs, _ := arg.(*jsonx.Object).Get(k)
				if _, has := obj.Get(k); has {
					for _, need := range needs.([]any) {
						_, has := obj.Get(need.(string))
						why = "missing beside " + k + ": " + need.(string)
						fail(has)
					}
				}
			}
		case "minProperties":
			fail(!isObj || len(obj.Keys) >= integer(arg))
		case "propertyNames":
			if isObj {
				for _, k := range obj.Keys {
					if !s.ok(arg, k) {
						bad = append(bad, Fault{Load: "sheet_shape", At: at + "/" + escape(k), Why: "not a legal name"})
					}
				}
			}
		case "properties", "additionalProperties":
			if isObj {
				bad = append(bad, s.members(o, obj, key, arg, at)...)
			}
		case "items":
			for i, e := range arr {
				bad = append(bad, s.check(arg, e, at+"/"+strconv.Itoa(i))...)
			}
		case "minItems":
			fail(!isArr || len(arr) >= integer(arg))
		case "maxItems":
			fail(!isArr || len(arr) <= integer(arg))
		case "uniqueItems":
			seen := map[string]bool{}
			for _, e := range arr {
				c := jsonx.Canonical(e)
				fail(!seen[c])
				seen[c] = true
			}
		case "minLength":
			fail(!isStr || utf8.RuneCountInString(str) >= integer(arg))
		case "maxLength":
			fail(!isStr || utf8.RuneCountInString(str) <= integer(arg))
		case "pattern":
			fail(!isStr || s.pattern(arg.(string)).MatchString(str))
		case "minimum", "maximum":
			if isNum {
				limit, _ := number(arg.(jsonx.Number))
				r, ok := number(n)
				fail(ok && (r.Cmp(limit) == 0 || r.Cmp(limit) > 0 == (key == "minimum")))
			}
		default:
			panic("sheet: the schema uses the unknown keyword " + key)
		}
	}
	return bad
}

// members checks the values of an object: those that `properties` names with
// their own schema, the others with `additionalProperties`.
func (s *shape) members(o, obj *jsonx.Object, key string, arg any, at string) []Fault {
	var bad []Fault
	props := jsonx.NewObject()
	if p, ok := o.Get("properties"); ok {
		props = p.(*jsonx.Object)
	}
	for _, k := range obj.Keys {
		v, _ := obj.Get(k)
		sub, named := props.Get(k)
		if key == "additionalProperties" {
			sub = arg
		}
		if named == (key == "properties") {
			bad = append(bad, s.check(sub, v, at+"/"+escape(k))...)
		}
		if s.first && bad != nil {
			return bad
		}
	}
	return bad
}

func (s *shape) pattern(p string) *regexp.Regexp {
	if s.patterns[p] == nil {
		s.patterns[p] = regexp.MustCompile(p)
	}
	return s.patterns[p]
}

func escape(k string) string { return strings.NewReplacer("~", "~0", "/", "~1").Replace(k) }

func integer(v any) int {
	n, err := strconv.Atoi(string(v.(jsonx.Number)))
	if err != nil {
		panic(fmt.Sprint("sheet: the schema has a number that is not whole: ", v))
	}
	return n
}

// number gives the value of a JSON number, false if its exponent is absurd.
func number(n jsonx.Number) (*big.Rat, bool) {
	if i := strings.IndexAny(string(n), "eE"); i >= 0 {
		if e, err := strconv.Atoi(string(n[i+1:])); err != nil || e > 1000 || e < -1000 {
			return new(big.Rat), false
		}
	}
	return new(big.Rat).SetString(string(n))
}

func hasType(arg, v any) bool {
	if list, ok := arg.([]any); ok {
		for _, t := range list {
			if hasType(t, v) {
				return true
			}
		}
		return false
	}
	switch v := v.(type) {
	case nil:
		return arg == "null"
	case bool:
		return arg == "boolean"
	case string:
		return arg == "string"
	case []any:
		return arg == "array"
	case *jsonx.Object:
		return arg == "object"
	case jsonx.Number:
		r, ok := number(v)
		return ok && (arg == "number" || arg == "integer" && r.IsInt())
	}
	return false
}
