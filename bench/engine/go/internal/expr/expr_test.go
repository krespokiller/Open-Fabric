package expr

import (
	"errors"
	"testing"
)

func TestGrammar(t *testing.T) {
	legal := []string{
		"a", "a.b", "not not a", "a is not null", "a in ('x', 'y''z')", "1 + 2 * 3 / 4.5", "prior(rec.l, item.f).g", "balance.b(x)", "account.a(x).owed",
		"(a or b) and not c", "90min", "a.not", "a.in.is", "a\n=\tb", "true", "null", "min(1, 2)",
	}
	for _, s := range legal {
		if _, err := Parse(s); err != nil {
			t.Errorf("%q: %v", s, err)
		}
	}
	wrong := []string{
		"", " ", "a b", "a = b = c", "a < b < c", "a . b", "a. b", "1 / 0", "1 / 0.00", "1 / a", "- 1", "-1", "1.", ".5", "'a", "a in ()", "a in (b)", "a is", "a is not",
		"and", "not", "a and", "size(a", "size(a,)", "f(a)", "size()", "Size(a)", "5 min", "5minx", "5m", "a == b", "a & b", "A.b(", "a.b.c(x)", "a.", "\u00e9", "a in ('x'", "5.5min", "a; b", "'a\x00b'",
	}
	for _, s := range wrong {
		if _, err := Parse(s); !errors.Is(err, ErrGrammar) {
			t.Errorf("%q: %v", s, err)
		}
	}
}

func TestSize(t *testing.T) {
	for s, ok := range map[string]bool{
		"1+1+1+1+1+1+1+1+1+1+1+1+1":                               true,  // 12
		"1+1+1+1+1+1+1+1+1+1+1+1+1+1":                             false, // 13
		"a is not null and b is null or not c":                    true,
		"if(a, if(b, 1, 2), if(c, 3, 4))":                         true,
		"if(a, if(b, if(c, 1, 2), 3), 4)":                         false,
		"if(a, coalesce(if(b, min(if(c, 1, 2), 3), 4), 5), 6)":    false,
		"coalesce(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14)": true,
	} {
		_, err := Parse(s)
		if ok != (err == nil) || !ok && !errors.Is(err, ErrComplex) {
			t.Errorf("%q: %v", s, err)
		}
	}
}
