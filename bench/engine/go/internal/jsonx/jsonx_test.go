package jsonx

import (
	"strings"
	"testing"
)

func TestRefused(t *testing.T) {
	for _, s := range []string{
		``, ` `, `{`, `{}x`, `{"a":1,"a":2}`, `{"a":{"b":1,"\u0062":2}}`, "\ufeff{}", `"\u0000"`, "\"\x00\"", `"\ud800"`, `"\udc00x"`, `"\ud800\u0041"`,
		"\"\xff\"", `01`, `1.`, `.5`, `+1`, `1e`, `nul`, `[1,]`, `{"a"}`, `{a:1}`, "\"\n\"", `"\x"`, `NaN`, `'a'`,
		strings.Repeat("[", 33) + strings.Repeat("]", 33),
	} {
		if v, err := Parse([]byte(s)); err == nil {
			t.Errorf("%q gives %v", s, v)
		}
	}
}

func TestRoundTrip(t *testing.T) {
	for in, out := range map[string]string{
		` { "b" : [ 1.50 , -0 , 1E+2 ] , "a" : "\ud83d\ude00\/\t" } `: `{"b":[1.50,-0,1E+2],"a":"😀/\u0009"}`,
		strings.Repeat("[", 32) + strings.Repeat("]", 32):             strings.Repeat("[", 32) + strings.Repeat("]", 32),
		`"\u2028\u007f"`: "\"\u2028\u007f\"",
	} {
		v, err := Parse([]byte(in))
		if err != nil {
			t.Errorf("%q: %v", in, err)
			continue
		}
		if got := string(Append(nil, v)); got != out {
			t.Errorf("%q gives %q, not %q", in, got, out)
		}
	}
}

func TestCanonical(t *testing.T) {
	same := [][2]string{{`{"a":1,"b":2}`, `{"b":2.0,"a":10e-1}`}, {`100`, `1e2`}, {`-0`, `0.000`}, {`0.10`, `1E-1`}, {`1e999999999999`, `10e999999999998`}, {`0e5`, `0`}}
	for _, c := range same {
		a, _ := Parse([]byte(c[0]))
		b, _ := Parse([]byte(c[1]))
		if Canonical(a) != Canonical(b) {
			t.Errorf("%s and %s: %s and %s", c[0], c[1], Canonical(a), Canonical(b))
		}
	}
	differ := [][2]string{{`[1,2]`, `[2,1]`}, {`1`, `"1"`}, {`1`, `-1`}, {`1`, `1.0000000000000000000001`}, {`null`, `false`}, {`["a,b"]`, `["a","b"]`}, {`10`, `1`}}
	for _, c := range differ {
		a, _ := Parse([]byte(c[0]))
		b, _ := Parse([]byte(c[1]))
		if Canonical(a) == Canonical(b) {
			t.Errorf("%s and %s are the same", c[0], c[1])
		}
	}
}
